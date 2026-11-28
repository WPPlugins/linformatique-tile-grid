<?php
/**
 * Plugin Name: Linformatique Tile Grid
 * Description: Add a grid of clickable tiles (image, title, link) to any page with a block. Tiles can come from your pages and posts or be added by hand.
 * Version: 1.0.0
 * Requires at least: 6.3
 * Requires PHP: 7.4
 * Author: L'Informatique pour les Néophytes
 * Author URI: https://www.linformatiquepourlesneophytes.fr/
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: linformatique-tile-grid
 *
 * @package Linformatique_Tile_Grid
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once plugin_dir_path( __FILE__ ) . 'includes/class-litg-block.php';

LITG_Block::instance();
