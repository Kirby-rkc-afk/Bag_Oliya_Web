<?php
declare(strict_types=1);

/** First-paint placeholders contain no sample account data or interactive controls. */
function app_loading_skeleton(string $kind = 'form', string $label = 'Loading your details…', int $count = 4): string {
    $line = '<span class="skeleton-line bo-skeleton"></span>';
    $status = '<span class="visually-hidden" role="status" data-loading-label>'.htmlspecialchars($label, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8').'</span>';
    $card = '<article class="product-card skeleton-card" aria-hidden="true"><div class="product-image bo-skeleton"></div><div class="product-info skeleton-copy">'.$line.$line.$line.$line.'</div></article>';
    if ($kind === 'header') return $status.'<div aria-hidden="true"><div class="announcement skeleton-announcement"><span class="bo-skeleton"></span></div><div class="site-header skeleton-site-header"><div class="header-main container"><span class="bo-skeleton skeleton-brand"></span><span class="bo-skeleton skeleton-nav"></span><span class="bo-skeleton skeleton-header-actions"></span></div><div class="header-search-row container"><span class="bo-skeleton skeleton-search"></span><span class="bo-skeleton skeleton-header-note"></span></div></div></div>';
    if ($kind === 'cards') return $status.str_repeat($card, max(1, min(8, $count)));
    if ($kind === 'rows') {
        $row = '<tr class="skeleton-row" aria-hidden="true">'.str_repeat('<td>'.$line.'</td>', 5).'</tr>';
        return str_repeat($row, 4);
    }
    $form = '<div class="skeleton-form" aria-hidden="true">'.$line.$line.'<div class="skeleton-fields">'.str_repeat('<span class="bo-skeleton skeleton-field"></span>', 4).'</div><span class="bo-skeleton skeleton-action"></span></div>';
    if ($kind === 'shopping') return $status.'<div class="skeleton-shopping" aria-hidden="true"><div class="skeleton-panel">'.$form.'</div><div class="skeleton-panel">'.$line.$line.'<div class="bo-skeleton skeleton-summary"></div>'.$line.'</div></div>';
    if ($kind === 'maker') return $status.'<div class="skeleton-maker" aria-hidden="true"><div class="bo-skeleton skeleton-cover"></div><div class="skeleton-panel">'.$line.$line.$line.'</div><div class="skeleton-shopping"><div class="skeleton-panel">'.$form.'</div><div class="skeleton-panel">'.$form.'</div></div></div>';
    if ($kind === 'workspace') return $status.'<div class="skeleton-workspace" aria-hidden="true"><aside class="skeleton-workspace-rail">'.str_repeat($line, 8).'</aside><div class="skeleton-workspace-main"><div class="skeleton-workspace-bar">'.$line.'</div><div class="skeleton-panel">'.$line.$line.'<div class="skeleton-metrics">'.str_repeat('<span class="bo-skeleton"></span>', 4).'</div>'.$form.'</div></div></div>';
    return $status.$form;
}
