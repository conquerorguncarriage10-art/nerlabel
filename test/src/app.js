document.addEventListener('DOMContentLoaded', () => {
    const pdfUpload = document.getElementById('pdfUpload');
    const imageUpload = document.getElementById('imageUpload');
    const addImageBtn = document.getElementById('addImageBtn');
    const pdfContainer = document.getElementById('pdf-container');
    const imageOverlay = document.getElementById('image-overlay');
    const saveButton = document.getElementById('saveButton');
    const pdfCanvas = document.getElementById('pdf-render');
    const ctx = pdfCanvas.getContext('2d');

    let lastClickX = 0;
    let lastClickY = 0;

    let currentPDF = null;
    let currentPage = null;

    // PDF Upload and Rendering
    pdfUpload.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (file) {
            const fileReader = new FileReader();
            fileReader.onload = async (event) => {
                const typedArray = new Uint8Array(event.target.result);
                try {
                    currentPDF = await pdfjsLib.getDocument(typedArray).promise;
                    currentPage = await currentPDF.getPage(1);

                    const viewport = currentPage.getViewport({scale: 1.5});
                    pdfCanvas.height = viewport.height;
                    pdfCanvas.width = viewport.width;

                    const renderContext = {
                        canvasContext: ctx,
                        viewport: viewport
                    };
                    currentPage.render(renderContext);
                } catch (error) {
                    console.error('Error loading PDF:', error);
                }
            };
            fileReader.readAsArrayBuffer(file);
        }
    });

    let imageAddMode = false;
    let imageAddPosition = { x: 0, y: 0 };

    // Add Image Button
    addImageBtn.addEventListener('click', () => {
        imageAddMode = true;
        document.body.style.cursor = 'crosshair';
        
        // Tạo thông báo tạm thời
        const notification = document.createElement('div');
        notification.id = 'image-add-notification';
        notification.textContent = 'Nhấp vào vị trí bạn muốn thêm ảnh';
        notification.style.position = 'fixed';
        notification.style.top = '20px';
        notification.style.left = '50%';
        notification.style.transform = 'translateX(-50%)';
        notification.style.backgroundColor = 'rgba(0,0,0,0.7)';
        notification.style.color = 'white';
        notification.style.padding = '10px';
        notification.style.borderRadius = '5px';
        notification.style.zIndex = '1000';
        document.body.appendChild(notification);
    });

    // Chọn vị trí thêm ảnh
    document.addEventListener('click', (e) => {
        if (!imageAddMode) return;

        // Kiểm tra xem click có trong workspace không
        const imageOverlay = document.getElementById('image-overlay');
        const rect = imageOverlay.getBoundingClientRect();
        
        // Kiểm tra tập trung vùng workspace
        const isInWorkspace = 
            e.clientX >= rect.left && 
            e.clientX <= rect.right && 
            e.clientY >= rect.top && 
            e.clientY <= rect.bottom;

        if (!isInWorkspace) return;

        e.preventDefault();

        // Xóa thông báo
        const existingNotification = document.getElementById('image-add-notification');
        if (existingNotification) {
            document.body.removeChild(existingNotification);
        }

        // Lưu vị trí click chính xác
        lastClickX = e.clientX - rect.left;
        lastClickY = e.clientY - rect.top;

        // Cập nhật imageAddPosition để giữ nguyên logic hiện tại
        imageAddPosition.x = lastClickX;
        imageAddPosition.y = lastClickY;

        // Kích hoạt chọn file
        imageUpload.value = '';
        imageUpload.click();

        // Thoát chế độ
        imageAddMode = false;
        document.body.style.cursor = 'default';
    });

    // Hủy bỏ chế độ bằng phím Escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && imageAddMode) {
            imageAddMode = false;
            document.body.style.cursor = 'default';
            const existingNotification = document.getElementById('image-add-notification');
            if (existingNotification) {
                document.body.removeChild(existingNotification);
            }
        }
    });

    // Xử lý upload ảnh
    imageUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = document.createElement('img');
                img.src = event.target.result;
                img.classList.add('draggable-image');
                
                img.style.width = '200px';
                img.style.position = 'absolute';
                img.style.left = `${lastClickX}px`;
                img.style.top = `${lastClickY}px`;

                img.addEventListener('mousedown', startDragging);
                imageOverlay.appendChild(img);

                // Hiển thị thông báo thành công
                const successNotification = document.createElement('div');
                successNotification.id = 'image-upload-notification';
                successNotification.textContent = 'Thêm ảnh thành công';
                successNotification.style.position = 'fixed';
                successNotification.style.top = '20px';
                successNotification.style.left = '50%';
                successNotification.style.transform = 'translateX(-50%)';
                successNotification.style.backgroundColor = 'rgba(0,255,0,0.7)';
                successNotification.style.color = 'white';
                successNotification.style.padding = '10px';
                successNotification.style.borderRadius = '5px';
                successNotification.style.zIndex = '1000';
                document.body.appendChild(successNotification);

                // Tự động xóa thông báo sau 3 giây
                setTimeout(() => {
                    if (document.body.contains(successNotification)) {
                        document.body.removeChild(successNotification);
                    }
                }, 3000);
            };
            reader.readAsDataURL(file);
        }
    });

    // Dragging functionality
    let isDragging = false;
    let currentImage = null;
    let offsetX, offsetY;

    function startDragging(e) {
        isDragging = true;
        currentImage = e.target;
        offsetX = e.clientX - currentImage.offsetLeft;
        offsetY = e.clientY - currentImage.offsetTop;
        
        currentImage.style.cursor = 'grabbing';
    }

    document.addEventListener('mousemove', (e) => {
        if (isDragging && currentImage) {
            currentImage.style.left = `${e.clientX - offsetX}px`;
            currentImage.style.top = `${e.clientY - offsetY}px`;
        }
    });

    document.addEventListener('mouseup', () => {
        if (currentImage) {
            currentImage.style.cursor = 'move';
            isDragging = false;
            currentImage = null;
        }
    });

    // Xuất PDF với các ảnh đã thêm
    async function exportPDFWithImages() {
        if (!currentPDF) {
            alert('Vui lòng tải lên PDF trước');
            return;
        }

        try {
            // Kiểm tra các thành phần cần thiết
            const editorWorkspace = document.querySelector('.editor-workspace');
            if (!editorWorkspace) {
                throw new Error('Không tìm thấy workspace');
            }

            // In ra thông tin debug
            console.log('Bắt đầu xuất PDF');
            console.log('Kích thước workspace:', editorWorkspace.offsetWidth, editorWorkspace.offsetHeight);

            // Tạo canvas để chụp toàn bộ workspace
            const canvas = await html2canvas(editorWorkspace, {
                scale: 2,  // Tăng độ phân giải
                useCORS: true,  // Cho phép tải ảnh từ các nguồn khác
                logging: true,  // Bật log để debug
                allowTaint: true,  // Cho phép vẽ các phần tử không cùng gốc
                backgroundColor: '#ffffff'  // Nền trắng để tránh trong suốt
            });

            // Log thông tin canvas
            console.log('Kích thước canvas:', canvas.width, canvas.height);

            // Chuyển canvas thành PDF
            const imgData = canvas.toDataURL('image/jpeg', 1.0);
            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF({
                orientation: 'p',
                unit: 'px',
                format: [canvas.width, canvas.height]
            });

            pdf.addImage(imgData, 'JPEG', 0, 0, canvas.width, canvas.height);
            pdf.save('exported_pdf.pdf');

            console.log('Xuất PDF thành công');

        } catch (error) {
            console.error('Lỗi xuất PDF:', error);
            console.error('Chi tiết lỗi:', {
                name: error.name,
                message: error.message,
                stack: error.stack
            });
            alert('Không thể xuất PDF. Chi tiết lỗi: ' + error.message);
        }
    }

    // Gắn sự kiện cho nút xuất PDF
    saveButton.addEventListener('click', exportPDFWithImages);

    imageAddMode = false;
});
