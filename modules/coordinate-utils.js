// Coordinate Utility Functions
// These functions can be imported if needed, but won't interfere with existing script

export function calculateGlobalCoordinates(rect, page) {
    const globalYOffset = window.globalYOffsetArr ? window.globalYOffsetArr[page - 1] : 0;
    
    if (typeof rect.left !== 'number' || typeof rect.top !== 'number') {
        console.warn('Invalid rect values:', rect);
        return null;
    }
    
    const globalX = rect.left;
    const globalY = rect.top + globalYOffset;
    
    if (isNaN(globalX) || isNaN(globalY)) {
        console.warn('NaN values generated for global coordinates', { rect, globalYOffset });
        return null;
    }
    
    return { 
        globalX: Number(globalX), 
        globalY: Number(globalY), 
        width: rect.width, 
        height: rect.height 
    };
}

export function updateCoordinates(annotation) {
    if (!annotation.rects || annotation.rects.length === 0) return [];
    
    const textLayer = document.querySelector('.textLayer');
    const textLayerRect = textLayer ? textLayer.getBoundingClientRect() : { left: 0, top: 0 };
    const globalYOffset = window.globalYOffsetArr ? window.globalYOffsetArr[annotation.page - 1] : 0;

    return annotation.rects.map(rect => ({
        globalX: rect.left + textLayerRect.left,
        globalY: rect.top + textLayerRect.top + globalYOffset,
        width: rect.width,
        height: rect.height
    }));
}