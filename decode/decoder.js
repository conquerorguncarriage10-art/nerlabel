document.addEventListener('DOMContentLoaded', () => {
    const jsonFileInput = document.getElementById('jsonFileInput');
    const dataContainer = document.getElementById('dataContainer');
    const connectionSvg = document.getElementById('connectionSvg');
    const SNAP_THRESHOLD = 50; // Khoảng cách snap (pixel)

    function findSnapPoints(element) {
        const snapPoints = [
            { x: element.offsetLeft, y: element.offsetTop },
            { x: element.offsetLeft + element.offsetWidth / 2, y: element.offsetTop },
            { x: element.offsetLeft + element.offsetWidth, y: element.offsetTop },
            { x: element.offsetLeft, y: element.offsetTop + element.offsetHeight / 2 },
            { x: element.offsetLeft + element.offsetWidth, y: element.offsetTop + element.offsetHeight / 2 },
            { x: element.offsetLeft, y: element.offsetTop + element.offsetHeight },
            { x: element.offsetLeft + element.offsetWidth / 2, y: element.offsetTop + element.offsetHeight },
            { x: element.offsetLeft + element.offsetWidth, y: element.offsetTop + element.offsetHeight }
        ];
        return snapPoints;
    }

    function findNearestSnapPoint(sourcePoint, targetElements) {
        let nearestPoint = null;
        let minDistance = Infinity;

        targetElements.forEach(target => {
            if (target === sourcePoint.element) return;

            const snapPoints = findSnapPoints(target);
            snapPoints.forEach(point => {
                const dx = sourcePoint.x - point.x;
                const dy = sourcePoint.y - point.y;
                const distance = Math.sqrt(dx * dx + dy * dy);

                if (distance < minDistance && distance <= SNAP_THRESHOLD) {
                    minDistance = distance;
                    nearestPoint = { x: point.x, y: point.y, element: target };
                }
            });
        });

        return nearestPoint;
    }

    function createDraggableElement(item) {
        const element = document.createElement('div');
        element.classList.add('draggable-item');
        
        // Xử lý nhiều định dạng JSON
        if (item.screenshot) {
            const img = document.createElement('img');
            img.src = item.screenshot.startsWith('data:') ? item.screenshot : `data:image/png;base64,${item.screenshot}`;
            element.appendChild(img);
        } else if (item.type === 'image') {
            const img = document.createElement('img');
            img.src = item.content.startsWith('data:') ? item.content : `data:image/png;base64,${item.content}`;
            element.appendChild(img);
        } else if (item.text || item.content) {
            element.textContent = item.text || item.content;
        } else {
            console.warn('Không thể xác định loại phần tử:', item);
            return null;
        }

        element.style.left = `${Math.random() * (dataContainer.clientWidth - 200)}px`;
        element.style.top = `${Math.random() * (dataContainer.clientHeight - 100)}px`;

        element.setAttribute('draggable', 'true');

        let isDragging = false;
        let startX, startY;
        let originalX, originalY;

        element.addEventListener('mousedown', (e) => {
            isDragging = true;
            startX = e.clientX - element.offsetLeft;
            startY = e.clientY - element.offsetTop;
            originalX = element.offsetLeft;
            originalY = element.offsetTop;
            element.style.cursor = 'grabbing';
        });

        document.addEventListener('mousemove', (e) => {
            if (isDragging) {
                const newX = e.clientX - startX;
                const newY = e.clientY - startY;

                // Tìm điểm snap gần nhất
                const sourcePoint = { x: newX + element.offsetWidth / 2, y: newY + element.offsetHeight / 2, element: element };
                const snapPoint = findNearestSnapPoint(sourcePoint, Array.from(dataContainer.children));

                if (snapPoint) {
                    // Điều chỉnh vị trí để snap
                    element.style.left = `${snapPoint.x - element.offsetWidth / 2}px`;
                    element.style.top = `${snapPoint.y - element.offsetHeight / 2}px`;
                } else {
                    // Di chuyển bình thường
                    element.style.left = `${newX}px`;
                    element.style.top = `${newY}px`;
                }
            }
        });

        document.addEventListener('mouseup', () => {
            isDragging = false;
            element.style.cursor = 'move';
        });

        return element;
    }

    jsonFileInput.addEventListener('change', (event) => {
        const file = event.target.files[0];
        const reader = new FileReader();

        reader.onload = (e) => {
            try {
                const jsonData = JSON.parse(e.target.result);
                console.log('Parsed JSON:', jsonData);

                // Hỗ trợ nhiều định dạng JSON
                const items = jsonData.annotations || jsonData.items || jsonData;

                if (!Array.isArray(items)) {
                    throw new Error('Dữ liệu không phải là mảng');
                }

                dataContainer.innerHTML = '';
                connectionSvg.innerHTML = '';

                items.forEach(item => {
                    const draggableElement = createDraggableElement(item);
                    if (draggableElement) {
                        dataContainer.appendChild(draggableElement);
                    }
                });

                if (dataContainer.children.length === 0) {
                    throw new Error('Không có phần tử nào được tạo');
                }
            } catch (error) {
                console.error('Lỗi phân tích JSON:', error);
                alert(`Lỗi: ${error.message}. Vui lòng kiểm tra định dạng JSON.`);
            }
        };

        reader.onerror = (error) => {
            console.error('Lỗi đọc tệp:', error);
            alert('Không thể đọc tệp JSON.');
        };

        reader.readAsText(file);
    });
});
