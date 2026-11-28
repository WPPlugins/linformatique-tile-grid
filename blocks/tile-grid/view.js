/*
 * Tile Grid block: visitor side.
 * Search bar: filters the tiles while typing (accents and case are ignored).
 */
( function () {
	'use strict';

	function normalize( text ) {
		return text
			.normalize( 'NFD' )
			.replace( /[\u0300-\u036f]/g, '' )
			.toLowerCase()
			.trim();
	}

	function init() {
		var inputs = document.querySelectorAll( '.litg-tile-grid .litg-search-input' );

		Array.prototype.forEach.call( inputs, function ( input ) {
			var block = input.closest( '.litg-tile-grid' );
			if ( ! block ) {
				return;
			}
			var cards = block.querySelectorAll( '.litg-card' );
			var message = block.querySelector( '.litg-no-results' );

			input.addEventListener( 'input', function () {
				var search = normalize( input.value );
				var visible = 0;

				Array.prototype.forEach.call( cards, function ( card ) {
					var title = normalize( card.querySelector( '.litg-card-title' ).textContent );
					var matches = search === '' || title.indexOf( search ) !== -1;
					card.hidden = ! matches;
					if ( matches ) {
						visible++;
					}
				} );

				if ( message ) {
					message.hidden = visible > 0;
				}
			} );
		} );
	}

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
