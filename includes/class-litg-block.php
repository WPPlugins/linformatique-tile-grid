<?php
/**
 * Tile Grid block: registration and server-side rendering.
 *
 * The block is dynamic: its HTML is generated here from the saved attributes,
 * so the published page always uses this code.
 *
 * @package Linformatique_Tile_Grid
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'LITG_Block' ) ) :

	/**
	 * Registers the "Tile Grid" block and renders it.
	 */
	final class LITG_Block {

		const BLOCK_DIR = 'blocks/tile-grid';

		/**
		 * Single instance.
		 *
		 * @var LITG_Block|null
		 */
		private static $instance = null;

		/**
		 * Returns the single instance.
		 *
		 * @return LITG_Block
		 */
		public static function instance() {
			if ( null === self::$instance ) {
				self::$instance = new self();
			}
			return self::$instance;
		}

		/**
		 * Hooks the block registration.
		 */
		private function __construct() {
			add_action( 'init', array( $this, 'register_block' ) );
		}

		/**
		 * Registers the block from its block.json file.
		 */
		public function register_block() {
			register_block_type(
				trailingslashit( dirname( __DIR__ ) ) . self::BLOCK_DIR,
				array( 'render_callback' => array( $this, 'render' ) )
			);
		}

		/**
		 * Renders the block for visitors.
		 *
		 * @param array $attributes Block attributes.
		 * @return string
		 */
		public function render( $attributes ) {
			$attributes = is_array( $attributes ) ? $attributes : array();
			$tiles      = $this->clean_tiles( isset( $attributes['tiles'] ) ? $attributes['tiles'] : array() );

			if ( empty( $tiles ) ) {
				return '';
			}

			$columns_desktop = $this->get_int( $attributes, 'columnsDesktop', 4, 2, 6 );
			$columns_mobile  = $this->get_int( $attributes, 'columnsMobile', 2, 1, 3 );
			$show_search     = ! empty( $attributes['showSearch'] );
			$wrapper         = get_block_wrapper_attributes( array( 'class' => 'litg-tile-grid' ) );

			$search     = '';
			$no_results = '';
			if ( $show_search ) {
				$input_id = wp_unique_id( 'litg-search-' );
				$search   = sprintf(
					'<div class="litg-search"><label class="litg-search-label" for="%1$s">%2$s</label><input type="search" id="%1$s" class="litg-search-input" placeholder="%3$s" autocomplete="off"></div>',
					esc_attr( $input_id ),
					esc_html__( 'Search this list', 'linformatique-tile-grid' ),
					esc_attr__( 'Type a word…', 'linformatique-tile-grid' )
				);

				$no_results = sprintf(
					'<p class="litg-no-results" hidden>%s</p>',
					esc_html__( 'No tile matches your search.', 'linformatique-tile-grid' )
				);
			}

			$cards = '';
			foreach ( $tiles as $tile ) {
				$image = '' !== $tile['image']
					? sprintf( '<img src="%s" alt="" loading="lazy">', esc_url( $tile['image'] ) )
					: '';
				$inner = sprintf(
					'<span class="litg-card-image">%1$s</span><span class="litg-card-title">%2$s</span>',
					$image,
					esc_html( $tile['title'] )
				);

				if ( '' !== $tile['link'] ) {
					$cards .= sprintf(
						'<a class="litg-card" href="%1$s" target="_blank" rel="noopener noreferrer">%2$s</a>',
						esc_url( $tile['link'] ),
						$inner
					);
				} else {
					$cards .= sprintf( '<div class="litg-card">%s</div>', $inner );
				}
			}

			$grid = sprintf(
				'<div class="litg-grid" style="%1$s">%2$s</div>',
				esc_attr( '--litg-columns-desktop:' . $columns_desktop . ';--litg-columns-mobile:' . $columns_mobile ),
				$cards
			);

			return sprintf( '<div %1$s>%2$s%3$s%4$s</div>', $wrapper, $search, $grid, $no_results );
		}

		/**
		 * Cleans each tile received from the editor before display.
		 *
		 * @param mixed $raw_tiles Raw list of tiles.
		 * @return array
		 */
		private function clean_tiles( $raw_tiles ) {
			$clean = array();
			if ( ! is_array( $raw_tiles ) ) {
				return $clean;
			}

			foreach ( array_slice( $raw_tiles, 0, 200 ) as $raw ) {
				if ( ! is_array( $raw ) ) {
					continue;
				}
				$title = isset( $raw['title'] ) && is_scalar( $raw['title'] ) ? sanitize_text_field( (string) $raw['title'] ) : '';
				if ( '' === $title ) {
					continue;
				}
				$clean[] = array(
					'title' => $title,
					'image' => $this->get_url( $raw, 'image' ),
					'link'  => $this->get_url( $raw, 'link' ),
				);
			}

			return $clean;
		}

		/**
		 * Reads a web address from a tile and cleans it.
		 *
		 * @param array  $tile Raw tile.
		 * @param string $key  Key to read (image or link).
		 * @return string
		 */
		private function get_url( $tile, $key ) {
			if ( ! isset( $tile[ $key ] ) || ! is_scalar( $tile[ $key ] ) ) {
				return '';
			}
			return esc_url_raw( trim( (string) $tile[ $key ], " \t\n\r\0\x0B" ) );
		}

		/**
		 * Reads an integer attribute and keeps it within bounds.
		 *
		 * @param array  $attributes Block attributes.
		 * @param string $key        Attribute name.
		 * @param int    $fallback   Default value.
		 * @param int    $min        Minimum.
		 * @param int    $max        Maximum.
		 * @return int
		 */
		private function get_int( $attributes, $key, $fallback, $min, $max ) {
			$value = isset( $attributes[ $key ] ) ? (int) $attributes[ $key ] : $fallback;
			return max( $min, min( $max, $value ) );
		}
	}

endif;
