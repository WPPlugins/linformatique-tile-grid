/*
 * Tile Grid block: editor.
 * Written without a build step: it uses the wp.* globals directly (no JSX).
 */
( function ( wp ) {
	'use strict';

	var h = wp.element.createElement;
	var useState = wp.element.useState;
	var useEffect = wp.element.useEffect;
	var __ = wp.i18n.__;
	var sprintf = wp.i18n.sprintf;
	var registerBlockType = wp.blocks.registerBlockType;
	var useBlockProps = wp.blockEditor.useBlockProps;
	var InspectorControls = wp.blockEditor.InspectorControls;
	var MediaUpload = wp.blockEditor.MediaUpload;
	var MediaUploadCheck = wp.blockEditor.MediaUploadCheck;
	var PanelBody = wp.components.PanelBody;
	var RangeControl = wp.components.RangeControl;
	var ToggleControl = wp.components.ToggleControl;
	var TextControl = wp.components.TextControl;
	var Button = wp.components.Button;
	var Spinner = wp.components.Spinner;
	var apiFetch = wp.apiFetch;

	/* ---------- Helpers ---------- */

	function newId() {
		return 't' + Date.now().toString( 36 ) + Math.random().toString( 36 ).slice( 2, 7 );
	}

	// Turns a WordPress title (with HTML entities) into plain text.
	function plainText( value ) {
		var doc = new window.DOMParser().parseFromString( String( value || '' ), 'text/html' );
		return doc.documentElement.textContent || '';
	}

	// Accepts a REST media object (media_details) or a media library object (sizes).
	function imageUrl( media ) {
		if ( ! media ) {
			return '';
		}
		var sizes = media.media_details ? media.media_details.sizes : media.sizes;
		sizes = sizes || {};
		var size = sizes.medium_large || sizes.medium;
		if ( size ) {
			return size.source_url || size.url || '';
		}
		return media.source_url || media.url || '';
	}

	function tileFromPost( post ) {
		var medias = post._embedded && post._embedded[ 'wp:featuredmedia' ];
		var media = medias && medias[ 0 ] ? medias[ 0 ] : null;
		return {
			id: newId(),
			title: plainText( post.title && post.title.rendered ),
			image: imageUrl( media ),
			link: post.link || ''
		};
	}

	/* ---------- Preview: same classes and same CSS as the published page ---------- */

	function Preview( tiles, columnsDesktop, columnsMobile, showSearch ) {
		return h( 'div', { className: 'litg-tile-grid litg-preview' },
			showSearch ? h( 'div', { className: 'litg-search' },
				h( 'label', { className: 'litg-search-label' }, __( 'Search this list', 'linformatique-tile-grid' ) ),
				h( 'input', { type: 'search', className: 'litg-search-input', disabled: true, placeholder: __( 'Type a word…', 'linformatique-tile-grid' ) } )
			) : null,
			tiles.length ? h( 'div', {
				className: 'litg-grid',
				style: { '--litg-columns-desktop': columnsDesktop, '--litg-columns-mobile': columnsMobile }
			},
				tiles.map( function ( tile ) {
					return h( 'div', { key: tile.id, className: 'litg-card' },
						h( 'span', { className: 'litg-card-image' },
							tile.image ? h( 'img', { src: tile.image, alt: '' } ) : null
						),
						h( 'span', { className: 'litg-card-title' }, tile.title )
					);
				} )
			) : h( 'p', { className: 'litg-empty' }, __( 'No tiles yet.', 'linformatique-tile-grid' ) )
		);
	}

	/* ---------- Block ---------- */

	function Edit( props ) {
		var attributes = props.attributes;
		var setAttributes = props.setAttributes;

		var tiles = attributes.tiles || [];
		var columnsDesktop = attributes.columnsDesktop || 4;
		var columnsMobile = attributes.columnsMobile || 2;
		var showSearch = !! attributes.showSearch;
		var isSelected = !! props.isSelected;

		var queryState = useState( '' );
		var query = queryState[ 0 ];
		var setQuery = queryState[ 1 ];

		var resultsState = useState( [] );
		var results = resultsState[ 0 ];
		var setResults = resultsState[ 1 ];

		var loadingState = useState( false );
		var loading = loadingState[ 0 ];
		var setLoading = loadingState[ 1 ];

		// The tile editor can be collapsed so only the preview stays visible while writing.
		var panelState = useState( true );
		var panelOpen = panelState[ 0 ];
		var setPanelOpen = panelState[ 1 ];

		var manualState = useState( { title: '', image: '', link: '' } );
		var manual = manualState[ 0 ];
		var setManual = manualState[ 1 ];

		// Search pages and posts (short delay while typing).
		useEffect( function () {
			var text = query.trim();
			if ( ! text ) {
				setResults( [] );
				setLoading( false );
				return undefined;
			}
			var cancelled = false;
			setLoading( true );
			var timer = window.setTimeout( function () {
				var params = 'search=' + encodeURIComponent( text ) + '&per_page=8&status=publish&_embed=wp:featuredmedia';
				Promise.all( [
					apiFetch( { path: '/wp/v2/pages?' + params } ),
					apiFetch( { path: '/wp/v2/posts?' + params } )
				] ).then( function ( responses ) {
					if ( cancelled ) {
						return;
					}
					var list = [];
					responses[ 0 ].forEach( function ( post ) {
						list.push( { key: 'p' + post.id, type: __( 'Page', 'linformatique-tile-grid' ), post: post } );
					} );
					responses[ 1 ].forEach( function ( post ) {
						list.push( { key: 'a' + post.id, type: __( 'Post', 'linformatique-tile-grid' ), post: post } );
					} );
					setResults( list );
					setLoading( false );
				} ).catch( function () {
					if ( ! cancelled ) {
						setResults( [] );
						setLoading( false );
					}
				} );
			}, 350 );
			return function () {
				cancelled = true;
				window.clearTimeout( timer );
			};
		}, [ query ] );

		function save( newTiles ) {
			setAttributes( { tiles: newTiles } );
		}

		function addTile( tile ) {
			save( tiles.concat( [ tile ] ) );
		}

		function updateTile( index, changes ) {
			var copy = tiles.slice();
			copy[ index ] = Object.assign( {}, copy[ index ], changes );
			save( copy );
		}

		function moveTile( index, direction ) {
			var target = index + direction;
			if ( target < 0 || target >= tiles.length ) {
				return;
			}
			var copy = tiles.slice();
			var temp = copy[ index ];
			copy[ index ] = copy[ target ];
			copy[ target ] = temp;
			save( copy );
		}

		function deleteTile( index ) {
			if ( ! window.confirm( __( 'Delete this tile?', 'linformatique-tile-grid' ) ) ) {
				return;
			}
			save( tiles.filter( function ( _, i ) {
				return i !== index;
			} ) );
		}

		function addManualTile() {
			addTile( {
				id: newId(),
				title: manual.title.trim(),
				image: manual.image,
				link: manual.link.trim()
			} );
			setManual( { title: '', image: '', link: '' } );
		}

		function TileRow( tile, index ) {
			var isLast = index === tiles.length - 1;
			return h( 'div', { key: tile.id, className: 'litg-row' },
				h( 'div', { className: 'litg-thumb-wrap' },
					tile.image
						? h( 'img', { className: 'litg-thumb', src: tile.image, alt: '' } )
						: h( 'div', { className: 'litg-thumb litg-thumb-empty' }, __( 'No image', 'linformatique-tile-grid' ) )
				),
				h( 'div', { className: 'litg-fields' },
					h( TextControl, {
						__nextHasNoMarginBottom: true,
						__next40pxDefaultSize: true,
						label: __( 'Title', 'linformatique-tile-grid' ),
						value: tile.title,
						onChange: function ( value ) {
							updateTile( index, { title: value } );
						}
					} ),
					h( TextControl, {
						__nextHasNoMarginBottom: true,
						__next40pxDefaultSize: true,
						label: __( 'Link', 'linformatique-tile-grid' ),
						type: 'url',
						value: tile.link,
						placeholder: 'https://',
						onChange: function ( value ) {
							updateTile( index, { link: value } );
						}
					} ),
					h( MediaUploadCheck, null,
						h( MediaUpload, {
							allowedTypes: [ 'image' ],
							onSelect: function ( media ) {
								updateTile( index, { image: imageUrl( media ) } );
							},
							render: function ( p ) {
								return h( Button, { variant: 'secondary', onClick: p.open },
									tile.image ? __( 'Change image', 'linformatique-tile-grid' ) : __( 'Choose image', 'linformatique-tile-grid' ) );
							}
						} )
					)
				),
				h( 'div', { className: 'litg-actions' },
					h( Button, { variant: 'secondary', disabled: index === 0, onClick: function () { moveTile( index, -1 ); } }, __( 'Move up', 'linformatique-tile-grid' ) ),
					h( Button, { variant: 'secondary', disabled: isLast, onClick: function () { moveTile( index, 1 ); } }, __( 'Move down', 'linformatique-tile-grid' ) ),
					h( Button, { variant: 'secondary', isDestructive: true, onClick: function () { deleteTile( index ); } }, __( 'Delete', 'linformatique-tile-grid' ) )
				)
			);
		}

		// The editor is shown only while the block is selected and not collapsed.
		var showPanel = isSelected && panelOpen;

		var blockProps = useBlockProps( { className: 'litg-editor' } );

		return h( 'div', blockProps,
			h( InspectorControls, null,
				h( PanelBody, { title: __( 'Display', 'linformatique-tile-grid' ), initialOpen: true },
					h( RangeControl, {
						__nextHasNoMarginBottom: true,
						__next40pxDefaultSize: true,
						label: __( 'Columns on computer', 'linformatique-tile-grid' ),
						value: columnsDesktop,
						min: 2,
						max: 6,
						onChange: function ( value ) {
							setAttributes( { columnsDesktop: value || 4 } );
						}
					} ),
					h( RangeControl, {
						__nextHasNoMarginBottom: true,
						__next40pxDefaultSize: true,
						label: __( 'Columns on mobile', 'linformatique-tile-grid' ),
						value: columnsMobile,
						min: 1,
						max: 3,
						onChange: function ( value ) {
							setAttributes( { columnsMobile: value || 2 } );
						}
					} ),
					h( ToggleControl, {
						__nextHasNoMarginBottom: true,
						label: __( 'Show a search bar for visitors', 'linformatique-tile-grid' ),
						checked: showSearch,
						onChange: function ( value ) {
							setAttributes( { showSearch: !! value } );
						}
					} )
				)
			),

			isSelected ? h( 'div', { className: 'litg-editor-toggle' },
				h( Button, {
					variant: panelOpen ? 'secondary' : 'primary',
					'aria-expanded': panelOpen,
					onClick: function () {
						setPanelOpen( ! panelOpen );
					}
				}, panelOpen ? __( 'Hide the tile editor', 'linformatique-tile-grid' ) : __( 'Show the tile editor', 'linformatique-tile-grid' ) )
			) : null,

			showPanel ? h( 'div', { className: 'litg-editor-panel' },

				h( 'h3', null, __( '1. Add a page or post from your site', 'linformatique-tile-grid' ) ),
				h( TextControl, {
					__nextHasNoMarginBottom: true,
					__next40pxDefaultSize: true,
					label: __( 'Type the name of the page or post', 'linformatique-tile-grid' ),
					value: query,
					onChange: setQuery
				} ),
				loading ? h( Spinner, null ) : null,
				( query.trim() && ! loading && results.length === 0 )
					? h( 'p', null, __( 'No results.', 'linformatique-tile-grid' ) ) : null,
				results.map( function ( result ) {
					return h( Button, {
						key: result.key,
						variant: 'secondary',
						className: 'litg-result',
						onClick: function () {
							addTile( tileFromPost( result.post ) );
							setQuery( '' );
						}
					}, sprintf(
						/* translators: 1: title of the page or post, 2: content type (Page or Post). */
						__( '+ %1$s (%2$s)', 'linformatique-tile-grid' ),
						plainText( result.post.title && result.post.title.rendered ),
						result.type
					) );
				} ),

				h( 'h3', null, __( '2. Or add a tile by hand', 'linformatique-tile-grid' ) ),
				h( TextControl, {
					__nextHasNoMarginBottom: true,
					__next40pxDefaultSize: true,
					label: __( 'Title', 'linformatique-tile-grid' ),
					value: manual.title,
					onChange: function ( value ) {
						setManual( function ( previous ) {
							return Object.assign( {}, previous, { title: value } );
						} );
					}
				} ),
				h( TextControl, {
					__nextHasNoMarginBottom: true,
					__next40pxDefaultSize: true,
					label: __( 'Link (web address)', 'linformatique-tile-grid' ),
					type: 'url',
					value: manual.link,
					placeholder: 'https://',
					onChange: function ( value ) {
						setManual( function ( previous ) {
							return Object.assign( {}, previous, { link: value } );
						} );
					}
				} ),
				manual.image ? h( 'img', { className: 'litg-thumb', src: manual.image, alt: '' } ) : null,
				h( MediaUploadCheck, null,
					h( MediaUpload, {
						allowedTypes: [ 'image' ],
						onSelect: function ( media ) {
							setManual( function ( previous ) {
								return Object.assign( {}, previous, { image: imageUrl( media ) } );
							} );
						},
						render: function ( p ) {
							return h( Button, { variant: 'secondary', onClick: p.open },
								manual.image ? __( 'Change image', 'linformatique-tile-grid' ) : __( 'Choose the image from the media library', 'linformatique-tile-grid' ) );
						}
					} )
				),
				h( 'div', { className: 'litg-add-button' },
					h( Button, {
						variant: 'primary',
						disabled: ! manual.title.trim(),
						onClick: addManualTile
					}, __( 'Add this tile', 'linformatique-tile-grid' ) )
				),

				h( 'h3', null, __( '3. Your tiles', 'linformatique-tile-grid' ) ),
				tiles.length
					? tiles.map( TileRow )
					: h( 'p', null, __( 'No tiles yet. Add one using one of the methods above.', 'linformatique-tile-grid' ) )
			) : null,

			showPanel ? h( 'h3', null, __( 'Preview (identical to the published page)', 'linformatique-tile-grid' ) ) : null,
			Preview( tiles, columnsDesktop, columnsMobile, showSearch )
		);
	}

	registerBlockType( 'litg/tile-grid', {
		edit: Edit,
		save: function () {
			// Dynamic block: PHP renders the output.
			return null;
		}
	} );
} )( window.wp );
