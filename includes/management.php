<?php
declare(strict_types=1);

/**
 * ============================================================================
 * BAG'OLIYA — CATALOG & ARTISAN MANAGEMENT ENGINE (includes/management.php)
 * ============================================================================
 * Dito pinapatakbo ang lahat ng administrative at artisan management operations:
 * 1. ARTISAN APPLICATION & KYC: Pagsusuri ng proof of craft, shop approval, at seller role assignment.
 * 2. PRODUCT CRUD & MODERATION: Pag-add, edit, at pag-moderate ng bayong catalog items.
 * 3. VISIBILITY GOVERNANCE: Admin controls para itago ang abusive products o tindahan.
 * 4. DISPUTE RESOLUTION: Pagsusuri at pag-archive ng mga reklamong binuksan ng customer.
 * ============================================================================
 */
function app_mgmt_rows(array $state, string $key): array
{
    return isset($state[$key]) && is_array($state[$key]) ? array_values(array_filter($state[$key], 'is_array')) : [];
}

function app_mgmt_index(array $rows, $id): ?int
{
    foreach ($rows as $index => $row) {
        if (isset($row['id']) && app_id($row['id'], $id)) return $index;
    }
    return null;
}

function app_mgmt_text($value, string $label, int $min = 0, int $max = 500): string
{
    if (!is_string($value) && !is_numeric($value)) app_fail("$label must be text.");
    $text = trim((string) $value);
    $length = function_exists('mb_strlen') ? mb_strlen($text, 'UTF-8') : strlen($text);
    if ($length < $min || $length > $max) app_fail("$label must contain $min to $max characters.");
    return $text;
}

function app_mgmt_role(array $actor, array $allowed): void
{
    $role = ($actor['role'] ?? '') === 'Admin' ? 'Administrator' : ($actor['role'] ?? '');
    if (($actor['status'] ?? '') !== 'Active' || !in_array($role, $allowed, true)) app_fail('Your account cannot perform this action.', 403);
}

function app_mgmt_next_id(array $state, string $key): int
{
    $ids = array_column(app_mgmt_rows($state, $key), 'id');
    if ($key === 'users') {
        foreach (app_mgmt_rows($state, 'applications') as $row) $ids[] = $row['userId'] ?? 0;
        foreach (app_mgmt_rows($state, 'creators') as $row) $ids[] = $row['userId'] ?? 0;
        foreach (app_mgmt_rows($state, 'orders') as $row) $ids[] = $row['customerId'] ?? 0;
    }
    if ($key === 'products') {
        foreach (app_mgmt_rows($state, 'orders') as $order) {
            foreach (($order['items'] ?? []) as $item) $ids[] = $item['productId'] ?? 0;
        }
    }
    $maximum = 0;
    foreach ($ids as $id) if (is_numeric($id)) $maximum = max($maximum, (int) $id);
    return $maximum + 1;
}

function app_mgmt_changed(array $state, array $submitted, string $key, callable $allowed, array $fields): array
{
    $current = app_mgmt_rows($state, $key);
    $changes = [];
    foreach (app_mgmt_rows($submitted, $key) as $next) {
        $index = app_mgmt_index($current, $next['id'] ?? null);
        if ($index === null || !$allowed($current[$index])) continue;
        foreach ($fields as $field) {
            if (!array_key_exists($field, $next)) continue;
            if (in_array($field, ['password', 'newPassword'], true) && ($next[$field] === '' || $next[$field] === null)) continue;
            $previous = $current[$index][$field] ?? null;
            $equal = in_array($field, ['price', 'salePrice', 'stock'], true) && is_numeric($previous) && is_numeric($next[$field])
                ? (float) $previous === (float) $next[$field]
                : $previous === $next[$field];
            if (!$equal) {
                if (isset($changes[$index])) app_fail('Submit one record change at a time.');
                $changes[$index] = ['index' => $index, 'old' => $current[$index], 'next' => $next];
                break;
            }
        }
    }
    if (count($changes) !== 1) app_fail('Choose one permitted record to update. Refresh the page and try again.');
    return array_values($changes)[0];
}

function app_mgmt_added(array $state, array $submitted, string $key): array
{
    $current = app_mgmt_rows($state, $key);
    $added = [];
    foreach (app_mgmt_rows($submitted, $key) as $next) {
        if (app_mgmt_index($current, $next['id'] ?? null) === null) $added[] = $next;
    }
    if (count($added) !== 1) app_fail('Submit exactly one new record. Refresh the page and try again.');
    return $added[0];
}

function app_mgmt_deleted(array $state, array $submitted, string $key, callable $allowed): array
{
    if (!isset($submitted[$key]) || !is_array($submitted[$key])) app_fail('A complete permitted record list is required for deletion.');
    $incoming = app_mgmt_rows($submitted, $key);
    $deleted = [];
    foreach (app_mgmt_rows($state, $key) as $index => $old) {
        if ($allowed($old) && app_mgmt_index($incoming, $old['id'] ?? null) === null) $deleted[] = ['index' => $index, 'old' => $old];
    }
    if (count($deleted) !== 1) app_fail('Choose exactly one permitted record to delete.');
    return $deleted[0];
}

function app_mgmt_shop(array $state, array $actor): array
{
    foreach (app_mgmt_rows($state, 'creators') as $index => $creator) {
        if (isset($creator['userId']) && app_id($creator['userId'], $actor['id'] ?? null)) return ['index' => $index, 'creator' => $creator];
    }
    app_fail('Your seller account does not have an approved shop.', 403);
}

function app_mgmt_number($value, string $label, bool $integer = false, bool $positive = false)
{
    if (is_bool($value) || !is_numeric($value)) app_fail("$label must be a valid number.");
    $number = (float) $value;
    if (!is_finite($number) || $number < 0 || ($positive && $number <= 0) || $number > 999999999 || ($integer && floor($number) !== $number)) app_fail("$label is outside the permitted range.");
    $result = $integer ? (int) $number : round($number, 2);
    if ($positive && $result <= 0) app_fail("$label must be at least 0.01.");
    return $result;
}

function app_mgmt_bool($value, string $label): bool
{
    if (!is_bool($value)) app_fail("$label must be true or false.");
    return $value;
}

function app_mgmt_phone($value, bool $required = false): string
{
    $phone = app_mgmt_text($value, 'Phone number', $required ? 1 : 0, 30);
    $normal = preg_replace('/[\s()-]/', '', $phone);
    if ($phone !== '' && !preg_match('/^(?:0|\+?63)9\d{9}$/', $normal)) app_fail('Enter a Philippine mobile number such as 09XXXXXXXXX or +639XXXXXXXXX.');
    return $phone;
}

function app_mgmt_email($value, array $state, $exceptId = null): string
{
    $email = strtolower(app_mgmt_text($value, 'Email address', 3, 254));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) app_fail('Enter a valid email address.');
    foreach (app_mgmt_rows($state, 'users') as $user) {
        if (($exceptId === null || !app_id($user['id'] ?? null, $exceptId)) && strtolower((string) ($user['email'] ?? '')) === $email) app_fail('This email address is already in use.');
    }
    return $email;
}

/** Existing media may be retained. New references must contain actual upload
 * bytes; accepting arbitrary URLs here would allow cross-account file reuse. */
function app_mgmt_media($value, $existing = '', bool $private = false, bool $required = false): string
{
    if (!is_string($value)) app_fail('Choose a valid image or document upload.');
    if ($value === $existing && $value !== '') return $value;
    if ($value === '') {
        if ($required) app_fail('An image is required.');
        return '';
    }
    if (!str_starts_with($value, 'data:')) app_fail('Choose the file again to upload its contents.');
    return app_store_media($value, $private);
}

function app_mgmt_photo_source($photo): string
{
    if (is_string($photo)) return $photo;
    if (!is_array($photo)) return '';
    return (string) ($photo['dataUrl'] ?? $photo['url'] ?? $photo['src'] ?? '');
}

function app_mgmt_photo($photo, array $existing, bool $private = false): array
{
    $source = app_mgmt_photo_source($photo);
    $retained = '';
    foreach ($existing as $old) if (app_mgmt_photo_source($old) === $source && $source !== '') { $retained = $source; break; }
    $stored = app_mgmt_media($source, $retained, $private, true);
    $name = is_array($photo) ? ($photo['name'] ?? 'Uploaded file') : 'Uploaded photo';
    $result = ['name' => app_mgmt_text($name, 'File name', 1, 255), 'dataUrl' => $stored];
    if (preg_match('/^data:([^;,]+);base64,/', $source, $match)) $result['type'] = $match[1];
    elseif (is_array($photo) && isset($photo['type'])) $result['type'] = app_mgmt_text($photo['type'], 'File type', 0, 100);
    return $result;
}

function app_mgmt_product(array $state, array $next, array $old, array $creator): array
{
    $row = $old;
    $row['name'] = app_mgmt_text($next['name'] ?? $old['name'] ?? '', 'Product name', 2, 100);
    $row['category'] = app_mgmt_text($next['category'] ?? $old['category'] ?? '', 'Category', 1, 80);
    if (!array_filter(app_mgmt_rows($state, 'categories'), static function ($category) use ($row) { return ($category['name'] ?? '') === $row['category']; })) app_fail('Choose an existing category.');
    $row['material'] = app_mgmt_text($next['material'] ?? $old['material'] ?? '', 'Material', 1, 60);
    $row['color'] = app_mgmt_text($next['color'] ?? $old['color'] ?? '', 'Color', 1, 40);
    $row['description'] = app_mgmt_text($next['description'] ?? $old['description'] ?? '', 'Product description', 10, 5000);
    $row['price'] = app_mgmt_number($next['price'] ?? $old['price'] ?? null, 'Price', false, true);
    $sale = array_key_exists('salePrice', $next) ? $next['salePrice'] : ($old['salePrice'] ?? null);
    $row['salePrice'] = $sale === null || $sale === '' ? null : app_mgmt_number($sale, 'Sale price', false, true);
    if ($row['salePrice'] !== null && $row['salePrice'] >= $row['price']) app_fail('Sale price must be lower than the regular price.');
    $row['stock'] = app_mgmt_number($next['stock'] ?? $old['stock'] ?? null, 'Stock', true);
    $row['active'] = app_mgmt_bool($next['active'] ?? $old['active'] ?? true, 'Publication status');
    $row['image'] = app_mgmt_media($next['image'] ?? $old['image'] ?? '', $old['image'] ?? '', false, true);
    $row['imagePosition'] = $row['image'] === ($old['image'] ?? '') ? ($old['imagePosition'] ?? '') : '';
    if (array_key_exists('images', $next)) {
        if (!is_array($next['images']) || count($next['images']) > 10) app_fail('Use no more than ten product photos.');
        $images = [];
        foreach ($next['images'] as $image) {
            $source = app_mgmt_photo_source($image);
            if ($source === ($next['image'] ?? '')) $images[] = $row['image'];
            else {
                $retained = '';
                foreach (($old['images'] ?? []) as $oldImage) if (app_mgmt_photo_source($oldImage) === $source) { $retained = $source; break; }
                $images[] = app_mgmt_media($source, $retained, false, true);
            }
        }
        $row['images'] = array_values(array_unique($images));
    }
    $row['creatorId'] = $creator['id'];
    $row['sellerId'] = $creator['sellerId'];
    $row['creator'] = $row['maker'] = $creator['name'];
    $row['location'] = $creator['location'] ?? '';
    $row['story'] = $creator['story'] ?? '';
    $row['updatedAt'] = app_now();
    return $row;
}

function app_mgmt_application(array $incoming, array $old, array $actor): array
{
    $row = $old;
    $row['shopName'] = app_mgmt_text($incoming['shopName'] ?? '', 'Shop name', 2, 80);
    $row['craftStory'] = app_mgmt_text($incoming['craftStory'] ?? $incoming['story'] ?? '', 'Craft story', 100, 5000);
    $row['story'] = $row['craftStory'];
    $row['phone'] = app_mgmt_phone($incoming['phone'] ?? '', true);
    $row['pickupAddress'] = app_mgmt_text($incoming['pickupAddress'] ?? '', 'Pickup address', 10, 1000);
    $row['socialUrl'] = app_mgmt_text($incoming['socialUrl'] ?? '', 'Social or portfolio URL', 0, 2000);
    if ($row['socialUrl'] !== '') {
        $url = parse_url($row['socialUrl']);
        if (!$url || !in_array(strtolower($url['scheme'] ?? ''), ['http', 'https'], true) || empty($url['host']) || strpos($url['host'], '.') === false || isset($url['user']) || isset($url['pass'])) app_fail('Enter a complete http:// or https:// portfolio URL.');
    }
    if (($incoming['termsAccepted'] ?? false) !== true) app_fail('Accept the seller application statement.');
    $photos = $incoming['samplePhotos'] ?? [];
    if (!is_array($photos) || count($photos) < 3 || count($photos) > 10) app_fail('Provide three to ten sample product photos.');
    $row['samplePhotos'] = [];
    foreach ($photos as $photo) $row['samplePhotos'][] = app_mgmt_photo($photo, $old['samplePhotos'] ?? []);
    $row['proof'] = null;
    if (!empty($incoming['proof'])) $row['proof'] = app_mgmt_photo($incoming['proof'], empty($old['proof']) ? [] : [$old['proof']], true);
    $row['termsAccepted'] = true;
    $row['userId'] = $actor['id'];
    $row['name'] = $actor['name'];
    $row['email'] = $actor['email'];
    $row['status'] = 'Pending';
    $row['reason'] = $row['rejectionReason'] = '';
    $row['submittedAt'] = $old['submittedAt'] ?? app_now();
    $row['updatedAt'] = app_now();
    return $row;
}

function app_mgmt_admin_protected(array $state, array $user, array $actor): bool
{
    if (app_id($user['id'] ?? null, $actor['id'] ?? null)) return true;
    $admins = array_filter(app_mgmt_rows($state, 'users'), static function ($entry) { return in_array($entry['role'] ?? '', ['Administrator', 'Admin'], true) && ($entry['status'] ?? '') === 'Active'; });
    return in_array($user['role'] ?? '', ['Administrator', 'Admin'], true) && ($user['status'] ?? '') === 'Active' && count($admins) <= 1;
}

function app_mgmt_application_active(array $application): bool
{
    return empty($application['deletedAt']) && ($application['status'] ?? '') !== 'Withdrawn';
}

function app_mgmt_application_verified(array $state, array $application): bool
{
    if (($application['status'] ?? '') === 'Approved' || !empty($application['creatorId']) || !empty($application['sellerId'])) return true;
    foreach (app_mgmt_rows($state, 'creators') as $creator) if (app_id($creator['userId'] ?? null, $application['userId'] ?? null)) return true;
    foreach (app_mgmt_rows($state, 'users') as $user) if (app_id($user['id'] ?? null, $application['userId'] ?? null) && ($user['role'] ?? '') === 'Seller') return true;
    return false;
}

function app_mgmt_password($password): string
{
    if (!is_string($password)) app_fail('Enter a valid password.');
    return app_password($password);
}

function app_management_command(array $state, array $submitted, array $actor, string $action): array
{
    $action = strtoupper(preg_replace('/[^A-Za-z0-9]+/', '_', trim($action)));
    $all = static function (array $row): bool { return true; };
    $sellerActions = ['PRODUCT_CREATED', 'PRODUCT_UPDATED', 'PRODUCT_DELETED', 'SHOP_PROFILE_UPDATED'];
    if (in_array($action, $sellerActions, true)) {
        app_mgmt_role($actor, ['Seller']);
        $shop = app_mgmt_shop($state, $actor);
        $creator = $shop['creator'];
        $owns = static function (array $row) use ($creator): bool { return app_id($row['sellerId'] ?? null, $creator['sellerId']); };
        if ($action === 'SHOP_PROFILE_UPDATED') {
            $target = app_mgmt_changed($state, $submitted, 'creators', static function ($row) use ($creator) { return app_id($row['id'] ?? null, $creator['id']); }, ['shopName', 'tagline', 'location', 'story', 'process', 'profilePhoto', 'coverPhoto']);
            $incoming = $target['next'];
            $updated = $creator;
            foreach (['shopName' => [2, 80], 'tagline' => [0, 120], 'location' => [2, 100], 'story' => [20, 5000], 'process' => [10, 5000]] as $field => $limits) $updated[$field] = app_mgmt_text($incoming[$field] ?? $creator[$field] ?? '', ucfirst($field), $limits[0], $limits[1]);
            foreach (['profilePhoto', 'coverPhoto'] as $field) $updated[$field] = app_mgmt_media($incoming[$field] ?? $creator[$field] ?? '', $creator[$field] ?? '');
            $updated['updatedAt'] = app_now();
            $state['creators'][$shop['index']] = $updated;
            return $state;
        }
        if ($action === 'PRODUCT_CREATED') {
            $candidates = [];
            foreach (app_mgmt_rows($submitted, 'products') as $next) {
                $index = app_mgmt_index(app_mgmt_rows($state, 'products'), $next['id'] ?? null);
                if ($index === null || (!$owns($state['products'][$index]) && $owns($next))) $candidates[] = $next;
            }
            if (count($candidates) !== 1) app_fail('Submit exactly one new product.');
            $row = app_mgmt_product($state, $candidates[0], [], $creator);
            $row['id'] = app_mgmt_next_id($state, 'products');
            $row['featured'] = $row['hidden'] = $row['removed'] = false;
            $row['createdAt'] = app_now();
            $row['badge'] = 'New from the maker';
            $row['details'] = ['Handcrafted in a small batch', 'See the maker profile for the story behind this piece'];
            $state['products'][] = $row;
            return $state;
        }
        if ($action === 'PRODUCT_UPDATED') {
            $target = app_mgmt_changed($state, $submitted, 'products', $owns, ['name', 'category', 'material', 'color', 'description', 'price', 'salePrice', 'stock', 'active', 'image', 'images']);
            if (!empty($target['old']['removed'])) app_fail('A removed product cannot be edited or republished.', 403);
            $state['products'][$target['index']] = app_mgmt_product($state, $target['next'], $target['old'], $creator);
            return $state;
        }
        $target = app_mgmt_deleted($state, $submitted, 'products', $owns);
        if (!empty($target['old']['removed'])) app_fail('An administratively removed listing cannot be deleted.', 403);
        foreach (app_mgmt_rows($state, 'orders') as $order) foreach (($order['items'] ?? []) as $item) if (app_id($item['productId'] ?? null, $target['old']['id'])) app_fail('This product has order history. Unpublish it instead of deleting it.');
        array_splice($state['products'], $target['index'], 1);
        return $state;
    }
    if ($action === 'APPLICATION_WITHDRAWN') {
        app_mgmt_role($actor, ['Customer']);
        $target = app_mgmt_changed($state, $submitted, 'applications', static function ($row) use ($actor) { return app_id($row['userId'] ?? null, $actor['id']); }, ['status']);
        $application = $target['old'];
        if (!app_mgmt_application_active($application) || ($application['status'] ?? '') !== 'Pending') app_fail('Only an active Pending application can be withdrawn.');
        if (($target['next']['status'] ?? '') !== 'Withdrawn') app_fail('The application status does not match this action.');
        $application['status'] = 'Withdrawn';
        $application['withdrawnAt'] = $application['updatedAt'] = app_now();
        $application['withdrawnBy'] = $actor['id'];
        $state['applications'][$target['index']] = $application;
        $state['sellerApplication'] = app_latest_application($state['applications'], $actor['id']);
        app_log($state, $actor, $action, $application['id'] . ': applicant withdrew the Pending application; verification history retained.');
        return $state;
    }
    if (in_array($action, ['SELLER_APPLICATION_SUBMITTED', 'SELLER_APPLICATION_UPDATED'], true)) {
        app_mgmt_role($actor, ['Customer']);
        $incomingState = $submitted;
        if (empty($incomingState['applications']) && is_array($submitted['sellerApplication'] ?? null)) $incomingState['applications'] = [$submitted['sellerApplication']];
        if ($action === 'SELLER_APPLICATION_SUBMITTED') {
            foreach (app_mgmt_rows($state, 'applications') as $application) {
                if (app_id($application['userId'] ?? null, $actor['id']) && app_mgmt_application_active($application) && in_array($application['status'] ?? '', ['Pending', 'Approved'], true)) app_fail('You already have an active Pending or Approved application.');
            }
            foreach (app_mgmt_rows($state, 'creators') as $creator) if (app_id($creator['userId'] ?? null, $actor['id'])) app_fail('This account already has a linked seller shop.');
            $incoming = app_mgmt_added($state, $incomingState, 'applications');
            $row = app_mgmt_application($incoming, [], $actor);
            $row['id'] = 'APP-' . bin2hex(random_bytes(10));
            $state['applications'][] = $row;
        } else {
            $target = app_mgmt_changed($state, $incomingState, 'applications', static function ($row) use ($actor) { return app_id($row['userId'] ?? null, $actor['id']) && app_mgmt_application_active($row) && ($row['status'] ?? '') === 'Pending'; }, ['shopName', 'craftStory', 'story', 'phone', 'pickupAddress', 'socialUrl', 'termsAccepted', 'samplePhotos', 'proof']);
            $state['applications'][$target['index']] = app_mgmt_application($target['next'], $target['old'], $actor);
        }
        $state['sellerApplication'] = app_latest_application($state['applications'], $actor['id']);
        return $state;
    }
    app_mgmt_role($actor, ['Administrator']);
    if ($action === 'APPLICATION_DELETED') {
        $target = app_mgmt_changed($state, $submitted, 'applications', $all, ['deletedAt', 'deletionReason']);
        $application = $target['old'];
        if (!empty($application['deletedAt'])) app_fail('This application is already archived.');
        if (app_mgmt_application_verified($state, $application)) app_fail('Approved applications and linked Seller verification records must be retained.');
        if (empty($target['next']['deletedAt'])) app_fail('Choose one application to archive.');
        $application['deletionReason'] = app_mgmt_text($target['next']['deletionReason'] ?? '', 'Archive reason', 1, 500);
        $application['deletedAt'] = $application['updatedAt'] = app_now();
        $application['deletedBy'] = $actor['id'];
        $state['applications'][$target['index']] = $application;
        $state['sellerApplication'] = app_latest_application($state['applications'], $actor['id']);
        app_log($state, $actor, $action, $application['id'] . ': application archived; ' . $application['deletionReason']);
        return $state;
    }
    if (in_array($action, ['SELLER_APPROVED', 'SELLER_REJECTED'], true)) {
        $target = app_mgmt_changed($state, $submitted, 'applications', static function ($row) { return app_mgmt_application_active($row) && ($row['status'] ?? '') === 'Pending'; }, ['status']);
        $expected = $action === 'SELLER_APPROVED' ? 'Approved' : 'Rejected';
        if (($target['next']['status'] ?? '') !== $expected) app_fail('The application status does not match this action.');
        $application = $target['old'];
        $application['reason'] = app_mgmt_text($target['next']['reason'] ?? '', 'Review note', $expected === 'Rejected' ? 1 : 0, 500);
        $application['rejectionReason'] = $expected === 'Rejected' ? $application['reason'] : '';
        if ($expected === 'Approved') {
            $userIndex = app_mgmt_index(app_mgmt_rows($state, 'users'), $application['userId'] ?? null);
            if ($userIndex === null || ($state['users'][$userIndex]['role'] ?? '') !== 'Customer') app_fail('This application must belong to an existing Customer account.');
            foreach (app_mgmt_rows($state, 'creators') as $creator) if (app_id($creator['userId'] ?? null, $application['userId'])) app_fail('This account already has a shop.');
            app_mgmt_text($application['craftStory'] ?? '', 'Craft story', 100, 5000);
            if (count($application['samplePhotos'] ?? []) < 3 || empty($application['termsAccepted'])) app_fail('The application must contain three photos and accepted terms before approval.');
            $user = $state['users'][$userIndex];
            $state['users'][$userIndex]['role'] = 'Seller';
            $id = app_mgmt_next_id($state, 'creators');
            $creator = ['id' => $id, 'userId' => $user['id'], 'sellerId' => 'seller-' . $id, 'name' => $user['name'], 'shopName' => $application['shopName'], 'tagline' => 'Thoughtfully crafted. Made for your everyday.', 'location' => 'Location not added yet', 'story' => $application['craftStory'] ?? $application['story'] ?? '', 'process' => '', 'memberSince' => (int) date('Y'), 'profilePhoto' => '', 'coverPhoto' => '', 'active' => true, 'hidden' => false, 'createdAt' => app_now()];
            $state['creators'][] = $creator;
            $application['creatorId'] = $id;
            $application['sellerId'] = $creator['sellerId'];
        }
        $application['status'] = $expected;
        $application['reviewedAt'] = app_now();
        $application['reviewedBy'] = $actor['id'];
        $state['applications'][$target['index']] = $application;
        if (app_id($state['sellerApplication']['id'] ?? null, $application['id'])) $state['sellerApplication'] = $application;
        return $state;
    }
    $productModeration = ['PRODUCT_FEATURED', 'PRODUCT_UNFEATURED', 'PRODUCT_HIDDEN', 'PRODUCT_SHOWN', 'PRODUCT_REMOVED'];
    if (in_array($action, $productModeration, true)) {
        $field = in_array($action, ['PRODUCT_FEATURED', 'PRODUCT_UNFEATURED'], true) ? 'featured' : ($action === 'PRODUCT_REMOVED' ? 'removed' : 'hidden');
        $expected = in_array($action, ['PRODUCT_FEATURED', 'PRODUCT_HIDDEN', 'PRODUCT_REMOVED'], true);
        $target = app_mgmt_changed($state, $submitted, 'products', static function ($row) { return empty($row['removed']); }, [$field]);
        if (($target['next'][$field] ?? false) !== $expected) app_fail('The product moderation flag does not match this action.');
        $row = $target['old'];
        $row[$field] = $expected;
        if ($field !== 'featured') {
            $row['moderationReason'] = app_mgmt_text($target['next']['moderationReason'] ?? '', 'Moderation reason', $action === 'PRODUCT_REMOVED' ? 1 : 0, 500);
            $row['moderationNote'] = $row['moderationReason'];
        }
        if ($action === 'PRODUCT_REMOVED') { $row['hidden'] = true; $row['removedByRole'] = 'Administrator'; }
        $row['moderatedAt'] = app_now();
        $row['moderatedBy'] = $actor['id'];
        $state['products'][$target['index']] = $row;
        return $state;
    }
    if (in_array($action, ['SHOP_HIDDEN', 'SHOP_SHOWN'], true)) {
        $expected = $action === 'SHOP_HIDDEN';
        $target = app_mgmt_changed($state, $submitted, 'creators', $all, ['hidden']);
        if (($target['next']['hidden'] ?? false) !== $expected) app_fail('The shop moderation flag does not match this action.');
        $row = $target['old'];
        $row['hidden'] = $expected;
        $row['moderationReason'] = app_mgmt_text($target['next']['moderationReason'] ?? '', 'Moderation reason', 0, 500);
        $row['moderationNote'] = $row['moderationReason'];
        $row['moderatedAt'] = app_now(); $row['moderatedBy'] = $actor['id'];
        $state['creators'][$target['index']] = $row;
        return $state;
    }
    if (in_array($action, ['CATEGORY_ADDED', 'CATEGORY_UPDATED', 'CATEGORY_DELETED'], true)) {
        if ($action === 'CATEGORY_DELETED') {
            $target = app_mgmt_deleted($state, $submitted, 'categories', $all);
            foreach (app_mgmt_rows($state, 'products') as $product) if (($product['category'] ?? '') === $target['old']['name']) app_fail('This category is still used by products. Move them to another category first.');
            array_splice($state['categories'], $target['index'], 1);
            return $state;
        }
        $target = $action === 'CATEGORY_UPDATED' ? app_mgmt_changed($state, $submitted, 'categories', $all, ['name', 'description']) : null;
        $incoming = $target ? $target['next'] : app_mgmt_added($state, $submitted, 'categories');
        $name = app_mgmt_text($incoming['name'] ?? '', 'Category name', 2, 80);
        foreach (app_mgmt_rows($state, 'categories') as $category) if ((!$target || !app_id($category['id'], $target['old']['id'])) && strcasecmp($category['name'], $name) === 0) app_fail('A category with this name already exists.');
        $row = ['id' => $target ? $target['old']['id'] : app_mgmt_next_id($state, 'categories'), 'name' => $name, 'description' => app_mgmt_text($incoming['description'] ?? '', 'Category description', 0, 1000)];
        if (!$target) $state['categories'][] = $row;
        else {
            $state['categories'][$target['index']] = $row;
            foreach ($state['products'] as &$product) if (($product['category'] ?? '') === $target['old']['name']) $product['category'] = $name;
            unset($product);
        }
        return $state;
    }
    if (in_array($action, ['USER_ADDED', 'USER_UPDATED', 'USER_DELETED', 'USER_STATUS_UPDATED'], true)) {
        if ($action === 'USER_DELETED') {
            $target = app_mgmt_deleted($state, $submitted, 'users', $all);
            $old = $target['old'];
            if (app_mgmt_admin_protected($state, $old, $actor)) app_fail('The current or last active Administrator cannot be deleted.');
            foreach (['creators' => 'userId', 'applications' => 'userId', 'orders' => 'customerId'] as $key => $field) foreach (app_mgmt_rows($state, $key) as $record) if (app_id($record[$field] ?? null, $old['id'])) app_fail('This account has shop, application, or order records. Disable it instead of deleting it.');
            foreach (['reviews'=>'customerId', 'reviewModerationHistory'=>'moderatedBy', 'accountRecoveryReferences'=>'userId'] as $key => $field) foreach (app_mgmt_rows($state,$key) as $record) if (app_id($record[$field] ?? null,$old['id'])) app_fail('This account has review or recovery history. Disable it instead of deleting it.');
            array_splice($state['users'], $target['index'], 1);
            return $state;
        }
        $target = $action === 'USER_ADDED' ? null : app_mgmt_changed($state, $submitted, 'users', $all, $action === 'USER_STATUS_UPDATED' ? ['status'] : ['name', 'email', 'phone', 'role', 'status', 'password', 'newPassword']);
        $incoming = $target ? $target['next'] : app_mgmt_added($state, $submitted, 'users');
        $old = $target ? $target['old'] : [];
        $row = $old;
        $row['id'] = $old['id'] ?? app_mgmt_next_id($state, 'users');
        if ($action === 'USER_STATUS_UPDATED') $row['status'] = $incoming['status'] ?? '';
        else {
            $row['name'] = app_mgmt_text($incoming['name'] ?? $old['name'] ?? '', 'Full name', 2, 120);
            $row['email'] = app_mgmt_email($incoming['email'] ?? $old['email'] ?? '', $state, $old['id'] ?? null);
            $row['phone'] = app_mgmt_phone($incoming['phone'] ?? $old['phone'] ?? '');
            $row['role'] = $incoming['role'] ?? $old['role'] ?? 'Customer';
            $row['status'] = $incoming['status'] ?? $old['status'] ?? 'Active';
            if (!in_array($row['role'], ['Customer', 'Seller', 'Administrator'], true)) app_fail('Choose a valid user role.');
            if ((!$target && $row['role'] === 'Seller') || ($target && $row['role'] !== ($old['role'] ?? '') && ($row['role'] === 'Seller' || ($old['role'] ?? '') === 'Seller'))) app_fail('Seller access is assigned only through an approved seller application.');
            $password = $incoming['newPassword'] ?? $incoming['password'] ?? '';
            if (!$target || $password !== '') {
                $row['passwordHash'] = app_mgmt_password($password);
                if ($target) $row['passwordResetAt'] = app_now();
            }
        }
        if (!in_array($row['status'], ['Active', 'Disabled'], true)) app_fail('Choose Active or Disabled account status.');
        if ($target && app_mgmt_admin_protected($state, $old, $actor) && ($row['status'] !== 'Active' || $row['role'] !== 'Administrator')) app_fail('Keep the current and last active Administrator enabled as an Administrator.');
        unset($row['password'], $row['newPassword']);
        $row['updatedAt'] = app_now();
        if ($target) $state['users'][$target['index']] = $row;
        else $state['users'][] = $row;
        if (app_id($state['profile']['id'] ?? null, $row['id'])) foreach (['name', 'email', 'phone'] as $field) if (isset($row[$field])) $state['profile'][$field] = $row[$field];
        return $state;
    }
    app_fail('Unsupported management action.', 400);
}
