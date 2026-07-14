// Relation Utility Functions
// These functions can be imported if needed, but won't interfere with existing script

export function renderCrossPageRelationArrows() {
    const relationArrowsContainer = document.getElementById('relationArrowsContainer');
    if (!relationArrowsContainer) return;

    relationArrowsContainer.innerHTML = '';

    const relations = window.relations || [];
    const annotations = window.annotations || [];

    relations.forEach(relation => {
        const sourceAnno = annotations.find(a => a.id === relation.sourceId);
        const targetAnno = annotations.find(a => a.id === relation.targetId);

        if (sourceAnno && targetAnno) {
            const sourceCoords = calculateArrowCoordinates(sourceAnno);
            const targetCoords = calculateArrowCoordinates(targetAnno);

            if (sourceCoords && targetCoords) {
                drawRelationArrow(relationArrowsContainer, sourceCoords, targetCoords, relation.type);
            }
        }
    });
}

function calculateArrowCoordinates(annotation) {
    if (!annotation.globalRects || annotation.globalRects.length === 0) return null;

    const rect = annotation.globalRects[0];
    return {
        x: rect.globalX + rect.width / 2,
        y: rect.globalY + rect.height / 2,
        page: annotation.page
    };
}

function drawRelationArrow(container, source, target, type) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.style.position = 'absolute';
    svg.style.top = '0';
    svg.style.left = '0';
    svg.style.pointerEvents = 'none';

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', source.x);
    line.setAttribute('y1', source.y);
    line.setAttribute('x2', target.x);
    line.setAttribute('y2', target.y);
    line.setAttribute('stroke', getRelationColor(type));
    line.setAttribute('stroke-width', '2');
    line.setAttribute('marker-end', 'url(#arrowhead)');

    svg.appendChild(line);
    container.appendChild(svg);
}

function getRelationColor(type) {
    const colorMap = {
        'dependency': 'blue',
        'coreference': 'green',
        'default': 'red'
    };
    return colorMap[type] || colorMap['default'];
}

export function addRelation(sourceId, targetId, type) {
    if (!window.relations) window.relations = [];
    window.relations.push({ sourceId, targetId, type });
    renderCrossPageRelationArrows();
}
