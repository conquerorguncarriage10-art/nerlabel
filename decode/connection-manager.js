class ConnectionManager {
    constructor(container) {
        this.container = container;
        this.svg = this.createSVGLayer();
        this.connections = [];
        this.selectedElements = [];
    }

    createSVGLayer() {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.classList.add('connection-layer');
        svg.style.position = 'absolute';
        svg.style.top = '0';
        svg.style.left = '0';
        svg.style.width = '100%';
        svg.style.height = '100%';
        svg.style.pointerEvents = 'none';
        this.container.appendChild(svg);
        return svg;
    }


    createConnection(sourceElement, targetElement) {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('stroke', 'blue');
        line.setAttribute('stroke-width', '2');

        const connection = {
            source: sourceElement,
            target: targetElement,
            line: line
        };

        this.connections.push(connection);
        this.svg.appendChild(line);
        this.updateConnectionPosition(connection);

        return connection;
    }

    updateConnectionPosition(connection) {
        const sourceRect = connection.source.getBoundingClientRect();
        const targetRect = connection.target.getBoundingClientRect();
        const containerRect = this.container.getBoundingClientRect();

        const sourceCenterX = sourceRect.left - containerRect.left + sourceRect.width / 2;
        const sourceCenterY = sourceRect.top - containerRect.top + sourceRect.height / 2;
        const targetCenterX = targetRect.left - containerRect.left + targetRect.width / 2;
        const targetCenterY = targetRect.top - containerRect.top + targetRect.height / 2;

        connection.line.setAttribute('x1', sourceCenterX);
        connection.line.setAttribute('y1', sourceCenterY);
        connection.line.setAttribute('x2', targetCenterX);
        connection.line.setAttribute('y2', targetCenterY);
    }

    updateAllConnections() {
        this.connections.forEach(connection => {
            this.updateConnectionPosition(connection);
        });
    }

    removeConnection(connection) {
        const index = this.connections.indexOf(connection);
        if (index > -1) {
            this.connections.splice(index, 1);
            this.svg.removeChild(connection.line);
        }
    }
}

window.ConnectionManager = ConnectionManager;
