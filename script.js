document.addEventListener('DOMContentLoaded', () => {
    // Hàm nhúng ảnh vào PDF một cách an toàn
    async function embedImagesIntoPdf(pdfDoc, targetPage = null) {
        // Tạo đối tượng theo dõi tọa độ ảnh cho từng trang
        const pageImageCoordinates = {};

        // Thu thập các ảnh đã thêm vào PDF
        const draggableImages = document.querySelectorAll('.draggable-image');
        console.log(`Số lượng ảnh để export: ${draggableImages.length}`);

        // Nhúng từng ảnh vào PDF
        for (const img of draggableImages) {
            try {
                // Debugging: Log image details
                console.group(`Image Embedding: ${img.src}`);
                console.log('Image element:', img);
                console.log('Image attributes:', {
                    src: img.src,
                    naturalWidth: img.naturalWidth,
                    naturalHeight: img.naturalHeight,
                    offsetWidth: img.offsetWidth,
                    offsetHeight: img.offsetHeight
                });

                // Fetch image with comprehensive error handling
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 10000);

                let response;
                try {
                    response = await fetch(img.src, { 
                        signal: controller.signal,
                        method: 'GET',
                        mode: 'cors',
                        cache: 'no-cache'
                    });
                    clearTimeout(timeoutId);
                } catch (fetchError) {
                    console.error('Fetch error:', fetchError);
                    console.groupEnd();
                    continue;
                }

                if (!response.ok) {
                    console.error(`Failed to fetch image: ${img.src}`);
                    console.error('Response status:', response.status, response.statusText);
                    console.groupEnd();
                    continue;
                }

                const imageBytes = await response.arrayBuffer();
                console.log('Image bytes length:', imageBytes.byteLength);

                // Kiểm tra loại ảnh và chọn phương thức nhúng phù hợp
                let pdfImage;
                try {
                    // Thử nhúng PNG trước
                    pdfImage = await pdfDoc.embedPng(imageBytes);
                    console.log('Embedded as PNG');
                } catch (pngError) {
                    try {
                        // Nếu không phải PNG, thử JPEG
                        pdfImage = await pdfDoc.embedJpg(imageBytes);
                        console.log('Embedded as JPEG');
                    } catch (jpgError) {
                        console.error('Unsupported image format:', pngError, jpgError);
                        console.groupEnd();
                        continue;
                    }
                }

                // Xác định trang và vị trí
                const pageContainer = img.closest('.pageContainer');
                if (!pageContainer) {
                    console.error('No page container found for image');
                    console.groupEnd();
                    continue;
                }

                let pageNum = parseInt(pageContainer.dataset.pageNum, 10) - 1;
                
                // If targetPage is specified, override the page number
                if (targetPage !== null && targetPage >= 0 && targetPage < pdfDoc.getPages().length) {
                    pageNum = targetPage;
                    console.log(`Targeting specific page: ${pageNum + 1}`);
                }
                const page = pdfDoc.getPages()[pageNum];

                // Lấy kích thước trang từ textLayer
                const textLayer = pageContainer.querySelector('.textLayer');
                const textLayerRect = textLayer.getBoundingClientRect();
                const pageWidth = textLayerRect.width;
                const pageHeight = textLayerRect.height;

                // Tính toán kích thước tối đa
                const maxWidth = pageWidth * 0.1; // Chiếm 20% chiều rộng trang
                const maxHeight = pageHeight * 0.1; // Chiếm 20% chiều cao trang

                // Tính toán tỷ lệ thu phóng
                const widthRatio = maxWidth / img.naturalWidth;
                const heightRatio = maxHeight / img.naturalHeight;
                const scaleFactor = Math.min(1, widthRatio, heightRatio);

                const width = img.naturalWidth * scaleFactor;
                const height = img.naturalHeight * scaleFactor;

                console.log('PDF Page Scaling Details:', {
                    pageWidth,
                    pageHeight,
                    maxWidth,
                    maxHeight,
                    scaleFactor,
                    finalWidth: width,
                    finalHeight: height
                });


                // Vẽ ảnh tại từng tọa độ
                // Tính toán trang và tọa độ cho ảnh
                console.group('Image Embedding Debug');
                console.log('Image element:', img);
                console.log('Image style:', img.style);
                console.log('Image computed style:', window.getComputedStyle(img));

                const imgTop = parseInt(img.style.top, 10) || parseInt(window.getComputedStyle(img).top, 10) || 0;
                const imgLeft = parseInt(img.style.left, 10) || parseInt(window.getComputedStyle(img).left, 10) || 0;
                
                console.log('Raw imgTop:', img.style.top);
                console.log('Parsed imgTop:', imgTop);
                console.log('Raw imgLeft:', img.style.left);
                console.log('Parsed imgLeft:', imgLeft);
                console.log('Page Height:', pageHeight);

                // Xác định trang của ảnh dựa trên toàn cầu trang
                const imagePageIndex = Math.floor(imgTop / pageHeight);
                
                // Tính toán tọa độ y trên trang, giảm xuống offsetHeight
                const y = pageHeight - (imgTop % pageHeight) - img.offsetHeight;
                const x = imgLeft;

                console.log('Actual Page Index:', imagePageIndex + 1);
                console.log('Page Height:', pageHeight);
                console.log('Image Top:', imgTop);
                console.log('Calculated Coordinates:', { x, y });

                // Kiểm tra số lượng trang
                const totalPages = pdfDoc.getPages().length;
                console.log('Total PDF Pages:', totalPages);

                // Vẽ ảnh đúng trang và tọa độ
                try {
                    const targetPage = pdfDoc.getPages()[imagePageIndex];
                    if (!targetPage) {
                        console.error(`Page ${imagePageIndex} does not exist!`);
                        return;
                    }

                    // Lấy kích thước trang PDF thực tế
                    const { width: pageWidth, height: pageHeight } = targetPage.getSize();

                    // Tính toán lại tọa độ x với trang PDF
                    const pdfX = (imgLeft / textLayerRect.width) * pageWidth;
                    const pdfY = pageHeight - ((imgTop % textLayerRect.height) / textLayerRect.height) * pageHeight - height;

                    // Vẽ ảnh vào trang
                    targetPage.drawImage(pdfImage, {
                        x: pdfX,
                        y: pdfY,
                        width: width,
                        height: height
                    });

                    console.log('PDF Page Size:', { pageWidth, pageHeight });
                    console.log('Text Layer Size:', { width: textLayerRect.width, height: textLayerRect.height });
                    console.log('Image Positioning:', {
                        imgLeft,
                        imgTop,
                        calculatedX: pdfX,
                        calculatedY: pdfY
                    });
                    console.log(`Embedded image on page ${imagePageIndex + 1} at coordinates (${pdfX}, ${pdfY})`);

                } catch (drawError) {
                    console.error('Error drawing image:', drawError);
                }
                console.groupEnd();

                console.groupEnd();
            } catch (error) {
                console.error('Lỗi khi nhúng ảnh vào PDF:', error);
                console.groupEnd();
            }
        }
        return pdfDoc;
    }
    // --- Export PDF (annotations: draw, note, text, box, đúng màu label) ---
    const exportPdfAnnoButton = document.getElementById('export-pdf-anno-button');
    if (exportPdfAnnoButton) {
        exportPdfAnnoButton.addEventListener('click', async () => {
            console.log('Export PDF Annotations Button Clicked!');
            console.time('ExportAnnotationsPerformance');
            // Prepare annotations silently before PDF export
            exportAnnotations(true);
            if (!fileInput.files || fileInput.files.length === 0) {
                alert('Bạn cần chọn file PDF gốc!');
                return;
            }
            // Đảm bảo pdf-lib đã được load
            if (typeof window.PDFLib === 'undefined') {
                alert('pdf-lib chưa được load!');
                return;
            }
            
            // Tính toán globalRects cho tất cả annotations
            if (annotations && Array.isArray(annotations)) {
                annotations.forEach(anno => {
                    // For text highlights, include globalRects
                    if (anno.rects && anno.globalRects) {
                        return;
                    }
                    // Tính toán globalRects cho text highlights nếu chưa có
                    if (anno.rects && !anno.globalRects) {
                        const textLayer = document.querySelector('.textLayer');
                        const textLayerRect = textLayer.getBoundingClientRect();
                        anno.globalRects = anno.rects.map(rect => {
                            const globalX = rect.left + textLayerRect.left;
                            const globalY = rect.top + textLayerRect.top + window.globalYOffsetArr[anno.page - 1];
                            console.log('Calculated globalRect:', {globalX, globalY, rect});
                            return {
                                globalX,
                                globalY
                            };
                        });
                    }
                    // Calculate global coordinates when creating a box
                    const calculateGlobalCoordinates = (rect, page) => {
                        const globalYOffset = window.globalYOffsetArr ? window.globalYOffsetArr[page - 1] : 0;
                        
                        // Validate rect values
                        if (typeof rect.left !== 'number' || typeof rect.top !== 'number') {
                            console.error('Invalid rect values:', rect);
                            return null;
                        }
                        
                        const globalX = rect.left;
                        const globalY = rect.top + globalYOffset;
                        
                        // Additional validation
                        if (isNaN(globalX) || isNaN(globalY)) {
                            console.error('NaN values generated for global coordinates:', {
                                rect,
                                globalYOffset,
                                globalX,
                                globalY
                            });
                            return null;
                        }
                        
                        return { 
                            globalX: Number(globalX), 
                            globalY: Number(globalY), 
                            width: rect.width, 
                            height: rect.height 
                        };
                    };

                    // Modify box creation to store global coordinates
                    if (anno.type === 'box') {
                        // Calculate and store global coordinates during box creation
                        if (anno.rects) {
                            const pageContainer = document.querySelector(`.pageContainer[data-page-num="${anno.page}"]`);
                            const pageRect = pageContainer ? pageContainer.getBoundingClientRect() : { left: 0, top: 0 };
                            const globalYOffset = window.globalYOffsetArr ? window.globalYOffsetArr[anno.page - 1] : 0;

                            const rect = anno.rects[0];
                            
                            // Tính toán global x, y
                            const calculatedGlobalX = rect.left;
                            const calculatedGlobalY = rect.top + globalYOffset;

                            // Kiểm tra và xử lý NaN
                            const globalX = isNaN(calculatedGlobalX) ? (anno.globalX || calculatedGlobalX) : calculatedGlobalX;
                            const globalY = isNaN(calculatedGlobalY) ? (anno.globalY || calculatedGlobalY) : calculatedGlobalY;

                            // Lưu lại global coordinates
                            anno.globalRects = [{
                                globalX: Math.round(globalX),
                                globalY: Math.round(globalY),
                                width: rect.width,
                                height: rect.height
                            }];

                            anno.globalX = Math.round(globalX);
                            anno.globalY = Math.round(globalY);

                            // Log thông tin để debug
                            console.log('Box Annotation Global Coordinates:', {
                                page: anno.page,
                                rect: rect,
                                globalYOffset,
                                calculatedGlobalX,
                                calculatedGlobalY,
                                finalGlobalX: globalX,
                                finalGlobalY: globalY
                            });
                        } else {
                            console.warn('No rects found for box annotation');
                        }
                    }
                    // For notes, include globalX/globalY
                    if (anno.type === 'note' && anno.x !== undefined && anno.y !== undefined && (anno.globalX === undefined || anno.globalY === undefined)) {
                        const pageContainer = document.querySelector(`.pageContainer[data-page-num="${anno.page}"]`);
                        if (pageContainer) {
                            const pageRect = pageContainer.getBoundingClientRect();
                            const globalYOffset = window.globalYOffsetArr ? window.globalYOffsetArr[anno.page - 1] : 0;
                            anno.globalX = anno.x + pageRect.left;
                            anno.globalY = anno.y + pageRect.top + globalYOffset;
                        }
                    }
                    if (anno.type === 'note' && anno.globalX !== undefined && anno.globalY !== undefined) {
                        return;
                    }
                    // For boxes, add global coordinates for corners if available
                    if (anno.type === 'box' && anno.cornersGlobal) {
                        return;
                    }
                    // Default
                    return;
                });
            }
            
            const file = fileInput.files[0];
            const reader = new FileReader();
            

            reader.onload = async function() {
    // Hàm vẽ lưới tọa độ và nhãn lên PDF-lib page
    function drawCoordGridOnPDFPage(page, pageWidth, pageHeight, globalYOffset, gridStep = 50, textLayerWidth, textLayerHeight) {
    // Lấy kích thước textLayer thực tế nếu chưa truyền vào
    if (typeof textLayerWidth === 'undefined' || typeof textLayerHeight === 'undefined') {
        // Tìm phần tử textLayer trên DOM (ưu tiên theo trang hiện tại nếu có)
        let textLayerElem = document.querySelector('.textLayer');
        if (textLayerElem) {
            textLayerWidth = textLayerElem.offsetWidth;
            textLayerHeight = textLayerElem.offsetHeight;
        } else {
            textLayerWidth = 1080;
            textLayerHeight = 810;
        }
    }

    // Đơn vị đo mới: pixel web
    const scaleX = pageWidth / textLayerWidth;
    const scaleY = pageHeight / textLayerHeight;


    // Ẩn các điểm đỏ (drawCircle) khi export PDF, chỉ giữ lại logic nếu cần debug
    // if (annotations && Array.isArray(annotations)) {
    //     annotations.forEach(anno => {
    //         if (anno.globalRects && Array.isArray(anno.globalRects)) {
    //             anno.globalRects.forEach(rect => {
    //                 // Vẽ chấm nếu nằm trong trang hiện tại
    //                 if (rect.globalY >= globalYOffset/scaleY && rect.globalY <= (globalYOffset + pageHeight)/scaleY) {
    //                     page.drawCircle({
    //                         x: rect.globalX * scaleX,
    //                         y: (rect.globalY*scaleY - globalYOffset),
    //                         size: 6,
    //                         color: PDFLib.rgb(1,0,0),
    //                         opacity: 1
    //                     });
    //                 }
    //             });
    //         }
    //     });
    // }

    // Hàm chuyển màu hex sang PDFLib.rgb
    function hexToRgbColor(hex) {
        hex = hex.replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(x => x + x).join('');
        const num = parseInt(hex, 16);
        return [
            ((num >> 16) & 255) / 255,
            ((num >> 8) & 255) / 255,
            (num & 255) / 255
        ];
    }
    // --- VẼ ĐƯỜNG NỐI GIỮA CÁC ĐIỂM CÓ RELATION ---
    if (window.relations && Array.isArray(window.relations)) {
        window.relations.forEach(rel => {
            const fromAnno = annotations.find(a => a.id === rel.fromId);
            const toAnno = annotations.find(a => a.id === rel.toId);
            
            if (fromAnno && toAnno && fromAnno.globalRects && toAnno.globalRects) {
                // Lấy điểm trung tâm của annotation
                const fromRect = fromAnno.globalRects[0];
                const toRect = toAnno.globalRects[0];
                // Lấy màu relation hoặc màu của toAnno
                const colorArr = (rel.color || (toAnno.color)) ? hexToRgbColor(rel.color || toAnno.color) : [0,0,0.7];
                const arrowColor = PDFLib.rgb(colorArr[0], colorArr[1], colorArr[2]);
                // Luôn xác định chiều from -> to
                let x1 = fromRect.globalX, y1 = fromRect.globalY;
                let x2 = toRect.globalX, y2 = toRect.globalY;
                // Biến phụ để tính toán clipping (không ảnh hưởng chiều mũi tên)
                let cx1 = x1, cy1 = y1, cx2 = x2, cy2 = y2;
                if (cy1 > cy2) {
                    [cx1, cy1, cx2, cy2] = [cx2, cy2, cx1, cy1];
                }
                const testYMin = globalYOffset/scaleY, testYMax = (globalYOffset + pageHeight)/scaleY;
                if ((cy1 < testYMin && cy2 < testYMin) || (cy1 > testYMax && cy2 > testYMax)) {
                    // Không giao trang
                } else {
                    // Nếu NaN, tính lại global x và y từ rect
                    if (isNaN(x1) || isNaN(y1) || isNaN(x2) || isNaN(y2)) {
                        const globalYOffset1 = window.globalYOffsetArr ? window.globalYOffsetArr[fromAnno.page - 1] : 0;
                        const globalYOffset2 = window.globalYOffsetArr ? window.globalYOffsetArr[toAnno.page - 1] : 0;
                        
                        const rect1 = fromAnno.rects[0];
                        const rect2 = toAnno.rects[0];
                        
                        x1 = rect1.left;
                        y1 = rect1.top + globalYOffset1;
                        x2 = rect2.left;
                        y2 = rect2.top + globalYOffset2;
                        
                        console.warn('Recalculated Global Coordinates with simple method:', { x1, y1, x2, y2 });
                    }
                    
                    let pA = null, pB = null;
                    function lerp(a, b, t) { return a + (b-a)*t; }
                    // Xác định lại chiều from->to cho clipping, nhưng luôn giữ đúng đầu from/to
                    let clipFrom = {x: x1, y: y1}, clipTo = {x: x2, y: y2};
                    if (y1 > y2) { // Nếu from ở dưới to, đảo lại để tính clipping
                        clipFrom = {x: x2, y: y2};
                        clipTo = {x: x1, y: y1};
                    }
                    // Tính toán clipping trên đoạn from-to (clipFrom, clipTo)
                    let cA = null, cB = null;
                    if (clipFrom.y >= testYMin && clipFrom.y <= testYMax) cA = {x: clipFrom.x*scaleX, y: clipFrom.y*scaleY - globalYOffset};
                    if (clipTo.y >= testYMin && clipTo.y <= testYMax) cB = {x: clipTo.x*scaleX, y: clipTo.y*scaleY - globalYOffset};
                    if (!cA) {
                        const t = (testYMin - clipFrom.y) / (clipTo.y - clipFrom.y);
                        cA = {x: lerp(clipFrom.x, clipTo.x, t)*scaleX, y: 0};
                    }
                    if (!cB) {
                        const t = (testYMax - clipFrom.y) / (clipTo.y - clipFrom.y);
                        cB = {x: lerp(clipFrom.x, clipTo.x, t)*scaleX, y: pageHeight};
                    }
                    // Map lại pA, pB đúng với from/to gốc
                    if (y1 <= y2) {
                        pA = cA;
                        pB = cB;
                    } else {
                        pA = cB;
                        pB = cA;
                    }
                    // Vẽ thân mũi tên (luôn from->to)
                    page.drawLine({
                        start: pA,
                        end: pB,
                        thickness: 2,
                        color: arrowColor
                    });
                    // Vẽ đầu mũi tên ở pB (luôn hướng về toAnno)
                    const arrowLength = 18;
                    const arrowAngle = Math.PI / 7;
                    const dx = pB.x - pA.x, dy = pB.y - pA.y;
                    const angle = Math.atan2(dy, dx);
                    const angle1 = angle - arrowAngle;
                    const angle2 = angle + arrowAngle;
                    const tip1 = {
                        x: pB.x - arrowLength * Math.cos(angle1),
                        y: pB.y - arrowLength * Math.sin(angle1)
                    };
                    const tip2 = {
                        x: pB.x - arrowLength * Math.cos(angle2),
                        y: pB.y - arrowLength * Math.sin(angle2)
                    };
                    page.drawLine({ start: pB, end: tip1, thickness: 2, color: arrowColor });
                    page.drawLine({ start: pB, end: tip2, thickness: 2, color: arrowColor });
                }
            }
        });
    }
    // --- VẼ LƯỚI ĐỒNG BỘ ĐƠN VỊ WEB (DUY NHẤT) ---
    const gridColor = PDFLib.rgb(0.85, 0.85, 0.85); // Màu xám nhạt
    const gridTextColor = PDFLib.rgb(0.5, 0.5, 0.5);
    // Ẩn luôn các đường lưới dọc khi export PDF (không vẽ drawLine theo x)
    // for (let x = 0; x <= textLayerWidth; x += gridStep) {
    //     page.drawLine({start: {x: x*scaleX, y: 0}, end: {x: x*scaleX, y: pageHeight}, thickness: 0.5, color: gridColor});
    // }
    // Ẩn hoàn toàn lưới khi export PDF (không vẽ drawLine, drawText lưới)
    // for (let y = 0; y <= textLayerHeight; y += gridStep) {
    //     const globalY = y + globalYOffset/scaleY;
    //     page.drawLine({start: {x: 0, y: y*scaleY}, end: {x: pageWidth, y: y*scaleY}, thickness: 0.5, color: gridColor});
    //     page.drawText(`(0,${Math.round(globalY)})`, {x: 2, y: y*scaleY+2, size: 7, color: gridTextColor, opacity: 0.7});
    // }
    // Ẩn lưới khi export PDF: Không vẽ grid nữa, chỉ giữ lại hàm cho mục đích khác nếu cần
    // for (let x = 0; x <= textLayerWidth; x += gridStep) {
    //     for (let y = 0; y <= textLayerHeight; y += gridStep) {
    //         const globalY = y + globalYOffset/scaleY;
    //         page.drawText(`(${x},${Math.round(globalY)})`, {x: x*scaleX+2, y: y*scaleY+2, size: 7, color: gridTextColor, opacity: 0.7});
    //     }
    // }
    // ĐÃ XOÁ HOÀN TOÀN MỌI ĐOẠN CODE VẼ LƯỚI/HỆ TOẠ ĐỘ KHÁC ngoài đoạn này.






}
                try {
                    const pdfBytes = new Uint8Array(reader.result);
                    const pdfDoc = await PDFLib.PDFDocument.load(pdfBytes);

            // Nhúng các ảnh vào PDF
            try {
                pdfDoc = await embedImagesIntoPdf(pdfDoc, 1); // Explicitly target page 2 (index 1)
            } catch (error) {
                console.error('Lỗi khi nhúng ảnh:', error);
            }
// Vẽ lưới tọa độ lên từng trang trước khi vẽ annotation
// Tính tổng chiều cao tất cả các trang
let totalHeight = 0;
let totalWidth = 0;
for (let i = 0; i < pdfDoc.getPageCount(); i++) {
    const page = pdfDoc.getPage(i);
    totalHeight += page.getHeight();
    totalWidth = Math.max(totalWidth, page.getWidth());
}

// Vẽ grid, gốc (0,0) ở trang cuối
let cumulativeHeight = 0;
for (let i = 0; i < pdfDoc.getPageCount(); i++) {
    const page = pdfDoc.getPage(i);
    const w = page.getWidth();
    const h = page.getHeight();
    // globalYOffset: y=0 ở trang cuối, các trang trên có y âm
    const globalYOffset = totalHeight - (cumulativeHeight + h);
    drawCoordGridOnPDFPage(page, w, h, globalYOffset, 50);
    cumulativeHeight += h;
}
                    // --- DRAW RELATIONS (arrows between related annotations) ---

        for (const anno of annotations) {
                        if (!anno.page) continue;
                        const pageIdx = (typeof anno.page === 'number' ? anno.page : parseInt(anno.page, 10)) - 1;
                        const page = pdfDoc.getPage(pageIdx);
                        if (!page) continue;
                        // Mapping DOM -> PDF
                        const pageContainer = document.querySelector(`.pageContainer[data-page-num="${anno.page}"]`);
                        if (!pageContainer) continue;
                        const domW = pageContainer.offsetWidth;
                        const domH = pageContainer.offsetHeight;
                        const pdfW = page.getWidth();
                        const pdfH = page.getHeight();
                        // --- DRAW ---
                        if (anno.type === 'draw' && Array.isArray(anno.path)) {
                            for (const line of anno.path) {
                                if (!Array.isArray(line) || line.length < 2) continue;
                                let pdfPoints = line.map(([x, y]) => [x / domW * pdfW, pdfH - (y / domH * pdfH)]);
                                for (let i = 1; i < pdfPoints.length; i++) {
                                    const [x1, y1] = pdfPoints[i - 1];
                                    const [x2, y2] = pdfPoints[i];
                                    page.drawLine({
                                        start: {x: x1, y: y1},
                                        end: {x: x2, y: y2},
                                        thickness: 2,
                                        color: PDFLib.rgb(...hexToRgb01(getLabelHexColor(anno.label) || '#ff0000'))
                                    });
                                }
                            }
                        }
                        // --- NOTE ---
                        else if (anno.type === 'note' && anno.x !== undefined && anno.y !== undefined && anno.text) {
                            const pdfX = anno.x / domW * pdfW;
                            const pdfY = pdfH - (anno.y / domH * pdfH) - 20;
                            page.drawRectangle({x: pdfX, y: pdfY, width: 100, height: 20, color: PDFLib.rgb(...hexToRgb01(getLabelHexColor(anno.label) || '#ffff00')), opacity: 0.7});
                            try {
                                // Tạo một canvas ẩn để vẽ text
                                const canvas = document.createElement('canvas');
                                const ctx = canvas.getContext('2d');
                                
                                // Đặt kích thước canvas dựa trên độ dài văn bản
                                const text = anno.text;
                                const fontSize = 12;
                                const padding = 5;
                                
                                // Đo chiều rộng của văn bản
                                ctx.font = `${fontSize}px Arial`;
                                const textWidth = ctx.measureText(text).width;
                                
                                // Đặt kích thước canvas
                                canvas.width = textWidth + padding * 2;
                                canvas.height = fontSize + padding * 2;
                                
                                // Vẽ nền trắng
                                ctx.fillStyle = 'white';
                                ctx.fillRect(0, 0, canvas.width, canvas.height);
                                
                                // Vẽ text
                                ctx.font = `${fontSize}px Arial`;
                                ctx.fillStyle = 'black';
                                ctx.textBaseline = 'top';
                                ctx.fillText(text, padding, padding);
                                
                                // Chuyển canvas thành ảnh và nhúng vào PDF
                                const imageData = canvas.toDataURL('image/png');
                                const imageBytes = await fetch(imageData).then(res => res.arrayBuffer());
                                const image = await pdfDoc.embedPng(imageBytes);
                                
                                // Vẽ ảnh vào PDF
                                page.drawImage(image, {
                                    x: pdfX + 5,
                                    y: pdfY + 5,
                                    width: image.width * 0.75, // Điều chỉnh kích thước nếu cần
                                    height: image.height * 0.75
                                });
                                
                            } catch (error) {
                                console.error('Error rendering text:', error);
                                // Draw a placeholder rectangle if text rendering fails
                                page.drawRectangle({
                                    x: pdfX + 5,
                                    y: pdfY + 5,
                                    width: 100,
                                    height: 15,
                                    color: PDFLib.rgb(0.8, 0, 0),
                                    borderColor: PDFLib.rgb(1, 0, 0),
                                    borderWidth: 1,
                                    opacity: 0.3
                                });
                                
                                // Show error indicator
                                try {
                                    page.drawText('!TEXT ERROR!', {
                                        x: pdfX + 5,
                                        y: pdfY + 5,
                                        size: 8,
                                        color: PDFLib.rgb(1, 0, 0)
                                    });
                                } catch (e) {}
                            }
                        }
                        // --- BOX & HIGHLIGHT ---
                        else if (anno.rects && anno.rects.length > 0) {
                            for (const rect of anno.rects) {
                                const {left, top, width, height} = rect;
                                const x = left / domW * pdfW;
                                const w = width / domW * pdfW;
                                const h = height / domH * pdfH;
                                const y = pdfH - (top / domH * pdfH) - h;
                                if (anno.type === 'box') {
                                    page.drawRectangle({x, y, width: w, height: h, borderColor: PDFLib.rgb(...hexToRgb01(getLabelHexColor(anno.label) || '#ff0000')), borderWidth: 2, color: PDFLib.rgb(...hexToRgb01(getLabelHexColor(anno.label) || '#ffcccc')), opacity: 0.2});
                                } else {
                                    // highlight
                                    page.drawRectangle({x, y, width: w, height: h, color: PDFLib.rgb(...hexToRgb01(getLabelHexColor(anno.label) || '#ffff00')), opacity: 0.35});
                                }
                            }
                        }
                    }
                    // Helper chuyển mã màu hex sang [r,g,b] 0-1
                    function hexToRgb01(hex) {
                        // Chuyển màu rgb/rgba hoặc hex về [r,g,b] 0-1
                        if (!hex) return [0,0,0];
                        if (hex.startsWith('rgb')) {
                            // rgb(255, 0, 0) hoặc rgba(255,0,0,1)
                            const arr = hex.match(/\d+/g);
                            if (!arr) return [0,0,0];
                            return [arr[0]/255, arr[1]/255, arr[2]/255];
                        }
                        hex = hex.replace('#', '');
                        if (hex.length === 3) hex = hex.split('').map(x => x + x).join('');
                        const num = parseInt(hex, 16);
                        return [(num >> 16 & 255) / 255, (num >> 8 & 255) / 255, (num & 255) / 255];
                    }
                    // Lấy màu hex gốc của label từ button, nếu không có trả về null
                    function getLabelHexColor(labelName) {
                        const btn = document.querySelector(`.label-button[data-label="${labelName}"]`);
                        if (!btn) return null;
                        let color = btn.style.backgroundColor;
                        // Nếu là rgb(a), convert sang hex
                        if (color.startsWith('rgb')) {
                            const arr = color.match(/\d+/g);
                            if (!arr) return null;
                            return '#' + arr.slice(0,3).map(x => (+x).toString(16).padStart(2, '0')).join('');
                        }
                        return color;
                    }
                    const outBytes = await pdfDoc.save();
                    const blob = new Blob([outBytes], {type: 'application/pdf'});
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = (currentFileName ? currentFileName.replace(/\.pdf$/i, '') : 'annotated') + '_anno.pdf';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                } catch (err) {
                    alert('Có lỗi khi xuất PDF annotation: ' + err);
                }
            };
            reader.readAsArrayBuffer(file);
        });
    }

    const fileInput = document.getElementById('file-input');
    const loadPdfButton = document.getElementById('load-pdf-button');
    const pdfViewer = document.getElementById('pdf-viewer');
    console.log('pdfViewer element:', pdfViewer); // Log the pdfViewer element
    const viewerContainer = document.getElementById('viewerContainer'); // Get the container
    console.log('viewerContainer element:', viewerContainer); // Log the viewerContainer element
    const labelList = document.getElementById('label-list');
    const annotationList = document.getElementById('annotation-list');
    const exportButton = document.getElementById('export-button');
    const controlsDiv = document.querySelector('.controls');
    const boxModeButton = document.createElement('button');
    boxModeButton.id = 'box-mode-button';
    boxModeButton.textContent = 'Box Mode';
    boxModeButton.style.marginLeft = '5px';
    boxModeButton.style.backgroundColor = '#6c757d';
    boxModeButton.style.color = 'white';
    boxModeButton.style.opacity = '0.6';
    controlsDiv.appendChild(boxModeButton);

    // Add Draw Mode and Note Mode buttons
    const drawModeButton = document.createElement('button');
    drawModeButton.id = 'draw-mode-button';
    drawModeButton.textContent = 'Draw Mode';
    drawModeButton.style.marginLeft = '5px';
    drawModeButton.style.backgroundColor = '#17a2b8';
    drawModeButton.style.color = 'white';
    drawModeButton.style.opacity = '0.6';
    controlsDiv.appendChild(drawModeButton);

    const noteModeButton = document.createElement('button');
    noteModeButton.id = 'note-mode-button';
    noteModeButton.textContent = 'Note Mode';
    noteModeButton.style.marginLeft = '5px';
    noteModeButton.style.backgroundColor = '#ffc107';
    noteModeButton.style.color = 'black';
    noteModeButton.style.opacity = '0.6';
    controlsDiv.appendChild(noteModeButton);

    let boxMode = false;
    let drawingBox = false;
    let boxStart = null;
    let boxPreviewDiv = null;

    // New modes: freehand draw and note
    let drawMode = false;
    let drawingFreehand = false;
    let currentDrawCanvas = null;
    let currentDrawCtx = null;
    let currentPath = [];

    let noteMode = false;

    // Configure PDF.js worker
    if (window.pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.11.338/pdf.worker.min.js';
    } else {
        console.error("PDF.js library not loaded!");
        alert("Error: PDF library failed to load. Please check the console.");
    }

    let currentPdfDoc = null; // Store the loaded PDF document object
    let currentFileName = null; // Store the name of the current file
    let annotations = [];
    let selectedLabel = null;
    let selectedTextInfo = null; // To store info about the selected text (will need refinement)
    let changingAnnotationId = null; // To store the ID of the annotation being relabeled

    // --- IMPORT JSON LOGIC ---
    const importJsonInput = document.getElementById('import-json-input');
    const importJsonButton = document.getElementById('import-json-button');
    if (importJsonButton && importJsonInput) {
        importJsonButton.addEventListener('click', () => {
            if (!importJsonInput.files || importJsonInput.files.length === 0) {
                alert('Please select a JSON file to import.');
                return;
            }
            const file = importJsonInput.files[0];
            const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const data = JSON.parse(e.target.result);
                    // Restore annotations
                    if (Array.isArray(data.annotations)) {
                        annotations = data.annotations;
                        updateAnnotationList();
                        // Optionally, redraw highlights and notes
                        // ...
                    } else {
                        alert('No annotations found in JSON.');
                    }
                    // Restore relations if present
                    if (Array.isArray(data.relations)) {
                        window.relations = data.relations;
                        // Optionally, redraw relations/arrows
                        if (typeof renderCrossPageRelationArrows === 'function') {
                            renderCrossPageRelationArrows();
                        } else if (typeof renderRelations === 'function') {
                            renderRelations();
                        }
                    }
                    // Restore labels if present
                    if (Array.isArray(data.labels)) {
                        // Remove old label buttons
                        labelList.innerHTML = '';
                        data.labels.forEach(label => {
                            addLabelButtonToSidebar(label.name, label.color);
                        });
                    }
                    // Restore relation types if present
                    if (Array.isArray(data.relationTypes)) {
                        window.relationTypes = data.relationTypes;
                        if (typeof renderRelationTypes === 'function') renderRelationTypes();
                    }
                    // Restore PDF file name if present
                    if (data.pdfFileName) {
                        currentFileName = data.pdfFileName;
                    }
                    alert('Annotations and settings imported from JSON.');
                } catch (err) {
                    alert('Failed to parse JSON: ' + err.message);
                }
            };
            reader.readAsText(file);
        });
    }

    // --- New Label Elements ---
    const newLabelNameInput = document.getElementById('new-label-name');
    const newLabelColorInput = document.getElementById('new-label-color');
    const addLabelButton = document.getElementById('add-label-button');

    // --- Event Listeners ---

    loadPdfButton.addEventListener('click', () => {
        if (fileInput.files.length > 0) {
            loadPdf(fileInput.files[0]);
        } else {
            alert('Please select a PDF file first.');
        }
    });

    // Event listener for adding a new label
    addLabelButton.addEventListener('click', () => {
        const labelName = newLabelNameInput.value.trim();
        const labelColor = newLabelColorInput.value;

        if (labelName) {
            addLabelButtonToSidebar(labelName, labelColor);
            newLabelNameInput.value = ''; // Clear input
            // Keep color input value for convenience, or reset if preferred
            // newLabelColorInput.value = '#ffff00';
        } else {
            alert('Please enter a label name.');
        }
    });

    // Function to add a label button to the sidebar
    function addLabelButtonToSidebar(name, color) {
        const button = document.createElement('button');
        button.classList.add('label-button');
        button.dataset.label = name;
        button.style.backgroundColor = color;
        button.textContent = name;
        labelList.appendChild(button);
        console.log(`Added new label: ${name} with color ${color}`);
    }

    // Initial population of labels (optional, if you want predefined labels)
    // You could call addLabelButtonToSidebar here for initial labels if they weren't in HTML

    // --- IMAGE ADDITION FUNCTIONALITY ---
    let imageAddMode = false;
    let lastClickX = 0;
    let lastClickY = 0;

    // Create hidden file input for image upload
    const imageUploadInput = document.createElement('input');
    imageUploadInput.type = 'file';
    imageUploadInput.accept = 'image/*';
    imageUploadInput.style.display = 'none';
    document.body.appendChild(imageUploadInput);

    // Add Image Button from Header
    const addImageBtn = document.getElementById('add-image-button');
    if (addImageBtn) {
        addImageBtn.addEventListener('click', () => {
            imageAddMode = true;
            document.body.style.cursor = 'crosshair';
            
            // Create temporary notification
            const notification = document.createElement('div');
            notification.id = 'image-add-notification';
            notification.textContent = 'Click on the PDF page where you want to add the image';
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
    }

    // Cancel image add mode with Escape key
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

    // Handle click on PDF viewer to add image
    viewerContainer.addEventListener('click', (event) => {
        if (!imageAddMode) return;

        const pageContainer = event.target.closest('.pageContainer');
        if (!pageContainer) return;

        event.preventDefault();

        // Remove notification
        const existingNotification = document.getElementById('image-add-notification');
        if (existingNotification) {
            document.body.removeChild(existingNotification);
        }

        // Get page number and calculate global coordinates
        const pageNum = parseInt(pageContainer.dataset.pageNum);
        const pageRect = pageContainer.getBoundingClientRect();
        const globalYOffset = window.globalYOffsetArr ? window.globalYOffsetArr[pageNum - 1] : 0;

        // Calculate click position relative to the page
        lastClickX = event.clientX - pageRect.left;
        lastClickY = event.clientY - pageRect.top + globalYOffset;
        
        // Store exact global click coordinates
        currentClickX = event.clientX;
        currentClickY = event.clientY;

        // Trigger file input
        imageUploadInput.value = ''; // Clear previous selection
        imageUploadInput.click();

        // Store the current page number for use in image upload
        currentPageNum = pageNum;

        // Exit image add mode
        imageAddMode = false;
        document.body.style.cursor = 'default';
    });

    // Handle image upload
    let currentPageNum = null; // Variable to store the current page number
    let currentClickX = null; // Store exact click X coordinate
    let currentClickY = null; // Store exact click Y coordinate
    imageUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                // Create image element
                const img = document.createElement('img');
                img.src = event.target.result;
                img.classList.add('draggable-image');
                
                // Get the viewer container
                const viewerContainer = document.getElementById('viewerContainer');
                
                // Style and position the image at exact click coordinates
                img.style.width = '200px'; // Default width, can be adjusted
                img.style.position = 'absolute';
                img.style.left = `${currentClickX - viewerContainer.getBoundingClientRect().left}px`;
                img.style.top = `${currentClickY - viewerContainer.getBoundingClientRect().top}px`;
                
                // Find the page container of the clicked page
                const pageContainer = document.querySelector(`.pageContainer[data-page-num="${currentPageNum}"]`);
                
                // Append image to the specific page's annotation layer
                if (pageContainer) {
                    const annotationLayerDiv = pageContainer.querySelector('.annotationLayer');
                    if (annotationLayerDiv) {
                        // Calculate global Y offset
                        let globalYOffset = 0;
                        const allPageContainers = document.querySelectorAll('.pageContainer');
                        allPageContainers.forEach(container => {
                            const pageNum = parseInt(container.dataset.pageNum, 10);
                            if (pageNum < currentPageNum) {
                                globalYOffset += container.offsetHeight;
                            }
                        });

                        // Adjust image position relative to the specific page
                        const pageRect = pageContainer.getBoundingClientRect();
                        img.style.left = `${currentClickX - pageRect.left}px`;
                        img.style.top = `${currentClickY - pageRect.top + globalYOffset}px`;
                        
                        // Ensure image is above page content
                        img.style.zIndex = '9999'; // Highest z-index to ensure visibility
                        img.style.position = 'absolute';
                        img.style.pointerEvents = 'auto';
                        img.style.border = '2px solid rgba(0, 123, 255, 0.5)'; // Subtle border
                        img.style.boxShadow = '0 4px 8px rgba(0, 0, 0, 0.1)'; // Soft shadow
                        
                        annotationLayerDiv.appendChild(img);
                    }
                }

                // Add dragging functionality
                img.addEventListener('mousedown', startDragging);

                // Add to annotation layer
                const annotationLayerDiv = document.querySelector('.annotationLayer');
                if (annotationLayerDiv) {
                    annotationLayerDiv.appendChild(img);
                }

                // Create annotation object for this image
                // Calculate global Y coordinate
                let globalYOffset = 0;
                const allPageContainers = document.querySelectorAll('.pageContainer');
                allPageContainers.forEach(container => {
                    const pageNum = parseInt(container.dataset.pageNum, 10);
                    if (pageNum < currentPageNum) {
                        globalYOffset += container.offsetHeight;
                    }
                });

                const pageRect = document.querySelector(`.pageContainer[data-page-num="${currentPageNum}"]`)?.getBoundingClientRect() || viewerContainer.getBoundingClientRect();
                
                const newAnnotation = {
                    type: 'image',
                    x: currentClickX - pageRect.left,
                    y: currentClickY - pageRect.top,
                    globalX: currentClickX,
                    globalY: currentClickY + globalYOffset,
                    width: 200,
                    height: 200 * (img.naturalHeight / img.naturalWidth),
                    src: event.target.result,
                    page: currentPageNum  // Add page number to the annotation
                };

                // Add to annotations array if it exists
                if (window.annotations && Array.isArray(window.annotations)) {
                    window.annotations.push(newAnnotation);
                }

                // Optional: Show success notification
                const successNotification = document.createElement('div');
                successNotification.textContent = 'Image added successfully';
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

                // Remove notification after 3 seconds
                setTimeout(() => {
                    document.body.removeChild(successNotification);
                }, 3000);
            };
            reader.readAsDataURL(file);
        }
    });

    // Dragging functionality for images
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

    // --- SIDEBAR TAB LOGIC ---
    const tabAnnoBtn = document.getElementById('tab-anno-btn');
    const tabExportBtn = document.getElementById('tab-export-btn');
    const sidebarAnno = document.getElementById('sidebar-anno-content');
    const sidebarExport = document.getElementById('sidebar-export-content');
    if (tabAnnoBtn && tabExportBtn && sidebarAnno && sidebarExport) {
        tabAnnoBtn.addEventListener('click', () => {
            tabAnnoBtn.classList.add('sidebar-tab-btn-active');
            tabExportBtn.classList.remove('sidebar-tab-btn-active');
            sidebarAnno.style.display = '';
            sidebarExport.style.display = 'none';
        });
        tabExportBtn.addEventListener('click', () => {
            tabExportBtn.classList.add('sidebar-tab-btn-active');
            tabAnnoBtn.classList.remove('sidebar-tab-btn-active');
            sidebarExport.style.display = '';
            sidebarAnno.style.display = 'none';
        });
    }

    // --- RELATION TYPE LOGIC ---
    window.relationTypes = window.relationTypes || [
        {name: 'relation', color: '#e91e63'}
    ];
    const addRelationBtn = document.getElementById('add-relation-button');
    const newRelationNameInput = document.getElementById('new-relation-name');
    const newRelationColorInput = document.getElementById('new-relation-color');
    const relationTypeListDiv = document.createElement('div');
    relationTypeListDiv.id = 'relation-type-list';
    relationTypeListDiv.style.margin = '8px 0';
    // Insert after add-relation-form
    const addRelationForm = document.getElementById('add-relation-form');
    if (addRelationForm && !addRelationForm.nextSibling?.id?.includes('relation-type-list')) {
        addRelationForm.parentNode.insertBefore(relationTypeListDiv, addRelationForm.nextSibling);
    }

    function renderRelationTypes() {
        relationTypeListDiv.innerHTML = '';
        window.relationTypes.forEach((rel, idx) => {
            const btn = document.createElement('button');
            btn.className = 'relation-type-btn';
            btn.textContent = rel.name;
            btn.style.background = rel.color;
            btn.style.color = '#222';
            btn.style.marginRight = '6px';
            btn.style.marginBottom = '4px';
            btn.style.border = '1px solid #aaa';
            btn.style.borderRadius = '6px';
            btn.style.padding = '2px 12px';
            btn.dataset.idx = idx;
            if (window.selectedRelationTypeIdx === idx) {
                btn.style.outline = '2px solid #007bff';
            }
            btn.addEventListener('click', function() {
                window.selectedRelationTypeIdx = idx;
                renderRelationTypes();
            });
            relationTypeListDiv.appendChild(btn);
        });
    }
    window.selectedRelationTypeIdx = 0;
    renderRelationTypes();

    if (addRelationBtn) {
        addRelationBtn.addEventListener('click', () => {
            const name = newRelationNameInput.value.trim();
            const color = newRelationColorInput.value;
            if (!name) {
                alert('Please enter a relation name!');
                return;
            }
            // Không cho trùng tên
            if (window.relationTypes.some(r => r.name === name)) {
                alert('Relation name already exists!');
                return;
            }
            window.relationTypes.push({name, color});
            newRelationNameInput.value = '';
            renderRelationTypes();
        });
    }

    // --- RELATION LOGIC ---
    window.relations = window.relations || [];
    function renderRelations() {
        // Hiển thị relation trong phần riêng biệt
        let relBox = document.getElementById('relation-box');
        if (!relBox) {
            relBox = document.createElement('div');
            relBox.id = 'relation-box';
            relBox.innerHTML = '<h2>Relation</h2><ul id="relation-list" style="margin:0;padding-left:16px;"></ul>';
            // Thêm vào dưới annotation-list
            const sidebar = document.querySelector('.sidebar');
            if (sidebar) sidebar.appendChild(relBox);
            else document.body.appendChild(relBox);
        }
        const relList = relBox.querySelector('#relation-list');
        relList.innerHTML = '';
        window.relations.forEach((rel, idx) => {
            // Tìm thông tin annotation đầu/cuối
            const anno1 = (window.annotations || annotations || []).find(a => a.id === rel.fromId);
            const anno2 = (window.annotations || annotations || []).find(a => a.id === rel.toId);
            // Lấy page nếu có
            const page1 = anno1 ? (anno1.page !== undefined ? anno1.page + 1 : '') : '';
            const page2 = anno2 ? (anno2.page !== undefined ? anno2.page + 1 : '') : '';
            // <li> style đặc biệt
            const li = document.createElement('li');
            li.setAttribute('data-relation-id', idx);
            li.className = 'relation-list-item';
            li.title = 'Left-click to jump to both highlights, Right-click to remove';
            // Màu border và background theo relation-type
            const relColor = rel.color || '#e91e63';
            li.style.borderLeft = `5px solid ${relColor}`;
            // Tạo màu nền nhạt từ màu chính
            function hexToRgba(hex, alpha=0.13) {
                let c = hex.replace('#','');
                if (c.length === 3) c = c[0]+c[0]+c[1]+c[1]+c[2]+c[2];
                const r = parseInt(c.substr(0,2),16);
                const g = parseInt(c.substr(2,2),16);
                const b = parseInt(c.substr(4,2),16);
                return `rgba(${r},${g},${b},${alpha})`;
            }
            li.style.background = hexToRgba(relColor, 0.13);
            li.style.margin = '3px 0';
            li.style.cursor = 'pointer';
            li.innerHTML = `<b>[${rel.relationType ? rel.relationType.toUpperCase() : 'RELATION'}]</b> <span style=\"color:#007bff\">${rel.fromLabel}</span> → <span style=\"color:#43a047\">${rel.toLabel}</span> (Page ${page1}→${page2})`;
            // Click: scroll đến annotation đầu/cuối (ưu tiên đầu)
            // --- Toggle cross-page annotation jump ---
            if (!window._relationJumpState) window._relationJumpState = {};
            li.addEventListener('click', function(e) {
                e.stopPropagation();
                const anno1 = (window.annotations || annotations || []).find(a => a.id === rel.fromId);
                const anno2 = (window.annotations || annotations || []).find(a => a.id === rel.toId);
                if (!anno1 || !anno2) return;
                if (anno1.page !== anno2.page) {
                    const key = rel.fromId + '-' + rel.toId;
                    if (!window._relationJumpState[key]) window._relationJumpState[key] = 0;
                    window._relationJumpState[key] = 1 - window._relationJumpState[key];
                    const targetAnno = window._relationJumpState[key] === 0 ? anno1 : anno2;
                    // Scroll to annotation highlight or page
                    const highlight = document.querySelector(`[data-annotation-id="${targetAnno.id}"]`);
                    if (highlight) highlight.scrollIntoView({behavior:'smooth', block:'center'});
                } else {
                    // Default: scroll to from annotation
                    const highlight = document.querySelector(`[data-annotation-id="${rel.fromId}"]`);
                    if (highlight) highlight.scrollIntoView({behavior:'smooth', block:'center'});
                }
            });
            // Right-click: remove relation
            li.addEventListener('contextmenu', function(e) {
                e.preventDefault();
                if (confirm('Remove this relation?')) {
                    // Xóa arrow SVG tương ứng
                    const rel = window.relations[idx];
                    const svg = document.querySelector('svg.annotation-arrow-svg');
                    if (svg && rel && rel.arrowId) {
                        const arrow = svg.querySelector(`[data-arrow-id="${rel.arrowId}"]`);
                        if (arrow) arrow.remove();
                    }
                    window.relations.splice(idx, 1);
                    renderRelations();
                }
            });
            relList.appendChild(li);
        });
    }
    window.renderRelations = renderRelations;

    // Listener for label button clicks (handles both predefined and new labels)
    labelList.addEventListener('click', (event) => {
        if (event.target.classList.contains('label-button')) {
            const clickedButton = event.target;
            const label = {
                name: clickedButton.dataset.label,
                color: clickedButton.style.backgroundColor
            };

            if (changingAnnotationId) {
                // If we are in the process of changing an annotation's label
                changeAnnotationLabel(changingAnnotationId, label);
                changingAnnotationId = null; // Exit change label mode
                 // Deselect any selected label button after changing
                document.querySelectorAll('.label-button.selected').forEach(btn => btn.classList.remove('selected'));
                selectedLabel = null;
            } else {
                 // Normal label selection for new annotations
                if (clickedButton.classList.contains('selected')) {
                    // If the clicked button is already selected, deselect it
                    clickedButton.classList.remove('selected');
                    selectedLabel = null;
                    console.log("Label deselected.");
                } else {
                    // Deselect previous label button visually
                    document.querySelectorAll('.label-button.selected').forEach(btn => btn.classList.remove('selected'));

                    // Select new label button
                    selectedLabel = label;
                    clickedButton.classList.add('selected'); // Add visual feedback
                    console.log(`Selected label: ${selectedLabel.name}`);

                    // If text was selected, apply it immediately
                    if (selectedTextInfo) {
                        applyLabel(selectedTextInfo, selectedLabel, selectedTextInfo.range); // Pass the range
                        selectedTextInfo = null; // Reset selection
                         // Clear the browser's text selection visually here
                         window.getSelection().removeAllRanges();
                    }
                }
            }
        }
    });

    // Listener for text selection within the PDF viewer
    // NOTE: This is a simplified approach. Real PDF text layer interaction is more complex.
    pdfViewer.addEventListener('mouseup', (event) => {
        console.log('Mouseup event detected on pdfViewer.'); // Log mouseup event
        handleTextSelection(event);
    });

    // Add a general click listener to see if any clicks are registered on pdfViewer
    pdfViewer.addEventListener('click', (event) => {
        console.log('General click event detected on pdfViewer.'); // Log general click event
    });

    // Add a general click listener to the parent container as well
    viewerContainer.addEventListener('click', (event) => {
        console.log('General click event detected on viewerContainer.'); // Log general click event on container
    });

    // We might need 'selectstart' or other events depending on the PDF library

    exportButton.addEventListener('click', exportAnnotations);

    boxModeButton.addEventListener('click', () => {
        boxMode = !boxMode;
        boxModeButton.style.opacity = boxMode ? '1.0' : '0.6';
        if (boxMode) {
            selectedTextInfo = null;
            window.getSelection().removeAllRanges();
            alert('Bounding box mode activated: select a label then draw a box.');
        }
    });

    // Toggle Draw Mode
    drawModeButton.addEventListener('click', () => {
        drawMode = !drawMode;
        drawModeButton.style.opacity = drawMode ? '1.0' : '0.6';
        if (drawMode) {
            boxMode = false;
            boxModeButton.style.opacity = '0.6';
            noteMode = false;
            noteModeButton.style.opacity = '0.6';
            alert('Draw mode activated: select a label then draw freehand.');
        }
    });

    // Toggle Note Mode
    noteModeButton.addEventListener('click', () => {
        noteMode = !noteMode;
        noteModeButton.style.opacity = noteMode ? '1.0' : '0.6';
        if (noteMode) {
            boxMode = false;
            boxModeButton.style.opacity = '0.6';
            drawMode = false;
            drawModeButton.style.opacity = '0.6';
            alert('Note mode activated: select a label then click to add a note.');
        }
    });

    // Bounding box drawing event listeners
    viewerContainer.addEventListener('mousedown', (event) => {
        if (!boxMode || event.button !== 0) return;
        const pageContainer = event.target.closest('.pageContainer');
        if (!pageContainer) return;
        event.preventDefault();
        drawingBox = true;
        const rect = pageContainer.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        boxStart = { pageNum: parseInt(pageContainer.dataset.pageNum, 10), x, y, pageContainer };
        boxPreviewDiv = document.createElement('div');
        boxPreviewDiv.style.position = 'absolute';
        boxPreviewDiv.style.border = `2px dashed ${selectedLabel ? selectedLabel.color : 'red'}`;
        boxPreviewDiv.style.left = `${x}px`;
        boxPreviewDiv.style.top = `${y}px`;
        boxPreviewDiv.style.zIndex = '2';
        pageContainer.querySelector('.annotationLayer').appendChild(boxPreviewDiv);
    });

    viewerContainer.addEventListener('mousemove', (event) => {
        if (!drawingBox || !boxStart) return;
        const pageContainer = boxStart.pageContainer;
        const rect = pageContainer.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const width = x - boxStart.x;
        const height = y - boxStart.y;
        boxPreviewDiv.style.width = `${Math.abs(width)}px`;
        boxPreviewDiv.style.height = `${Math.abs(height)}px`;
        boxPreviewDiv.style.left = `${width < 0 ? x : boxStart.x}px`;
        boxPreviewDiv.style.top = `${height < 0 ? y : boxStart.y}px`;
    });

    viewerContainer.addEventListener('mouseup', (event) => {
        if (!drawingBox || !boxStart) return;
        drawingBox = false;
        const pageContainer = boxStart.pageContainer;
        const rect = pageContainer.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const left = Math.min(boxStart.x, x);
        const top = Math.min(boxStart.y, y);
        const width = Math.abs(x - boxStart.x);
        const height = Math.abs(y - boxStart.y);
        if (boxPreviewDiv) {
            boxPreviewDiv.remove();
        }
        if (!selectedLabel) {
            alert('Please select a label before drawing a box.');
            boxStart = null;
            return;
        }
        const newAnnotation = {
            id: `anno-${Date.now()}-${Math.random().toString(16).slice(2)}`,
            type: 'box',
            text: '',
            label: selectedLabel.name,
            color: selectedLabel.color,
            page: boxStart.pageNum,
            rects: [{ top, left, width, height }],
        };
        annotations.push(newAnnotation);
        const annotationLayerDiv = pageContainer.querySelector('.annotationLayer');
        // --- Render interactive control points for the box annotation ---
        // Four corners: top-left, top-right, bottom-left, bottom-right
        const points = [
            { x: left, y: top },
            { x: left + width, y: top },
            { x: left, y: top + height },
            { x: left + width, y: top + height }
        ];
        // --- Box background fill (semi-transparent, hardcoded for debug) ---
        const boxFill = document.createElement('div');
        boxFill.style.position = 'absolute';
        boxFill.style.left = `${left}px`;
        boxFill.style.top = `${top}px`;
        boxFill.style.width = `${width}px`;
        boxFill.style.height = `${height}px`;
        // Set boxFill background color to match label color with alpha, robust for all color formats
        function colorToRGBA(color, alpha = 0.2) {
            // If already rgba, just replace alpha
            if (color.startsWith('rgba')) {
                return color.replace(/rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)/, `rgba($1,$2,$3,${alpha})`);
            }
            // If hex, convert to rgba
            if (/^#([0-9A-F]{3}){1,2}$/i.test(color)) {
                const hex = color.replace('#', '');
                const bigint = parseInt(hex, 16);
                let r, g, b;
                if (hex.length === 6) {
                    r = (bigint >> 16) & 255;
                    g = (bigint >> 8) & 255;
                    b = bigint & 255;
                } else if (hex.length === 3) {
                    r = ((bigint >> 8) & 15) * 17;
                    g = ((bigint >> 4) & 15) * 17;
                    b = (bigint & 15) * 17;
                }
                return `rgba(${r},${g},${b},${alpha})`;
            }
            // Otherwise, try to parse named color
            const temp = document.createElement('div');
            temp.style.color = color;
            document.body.appendChild(temp);
            const rgb = getComputedStyle(temp).color;
            document.body.removeChild(temp);
            // rgb will be like 'rgb(255, 165, 0)'
            const rgbMatch = rgb.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
            if (rgbMatch) {
                return `rgba(${rgbMatch[1]},${rgbMatch[2]},${rgbMatch[3]},${alpha})`;
            }
            // fallback to transparent
            return `rgba(0,0,0,${alpha})`;
        }
        boxFill.style.background = colorToRGBA(selectedLabel.color, 0.35);
        boxFill.style.pointerEvents = 'none';
        boxFill.style.zIndex = 4;
        boxFill.dataset.annotationId = newAnnotation.id;
        annotationLayerDiv.appendChild(boxFill);

        // Capture screenshot for box annotation
        const captureBoxScreenshot = async (boxElement) => {
            try {
                // Dynamically import html2canvas if not already loaded
                if (typeof html2canvas === 'undefined') {
                    const script = document.createElement('script');
                    script.src = 'https://html2canvas.hertzen.com/dist/html2canvas.min.js';
                    await new Promise((resolve, reject) => {
                        script.onload = resolve;
                        script.onerror = reject;
                        document.head.appendChild(script);
                    });
                }

                // Ensure html2canvas is available
                await new Promise(resolve => setTimeout(resolve, 100));

                // Find the page container for context
                const pageContainer = boxElement.closest('.pageContainer');
                if (!pageContainer) return;

                // Capture screenshot
                const canvas = await html2canvas(pageContainer, {
                    x: boxElement.offsetLeft,
                    y: boxElement.offsetTop,
                    width: boxElement.offsetWidth,
                    height: boxElement.offsetHeight,
                    scale: 1,
                    useCORS: true,
                    logging: false
                });

                // Convert to base64
                const base64Screenshot = canvas.toDataURL('image/png');
                
                // Store in annotation
                newAnnotation.screenshot = base64Screenshot;
            } catch (error) {
                console.error('Failed to capture box screenshot:', error);
            }
        };

        // Call screenshot capture after a short delay to ensure rendering
        setTimeout(() => {
            const boxElement = document.querySelector(`[data-annotation-id="${newAnnotation.id}"]`);
            if (boxElement) {
                captureBoxScreenshot(boxElement);
            }
        }, 100);
        // Optionally, draw a dashed rectangle connecting the points for visual feedback
        const boxOutline = document.createElement('div');
        boxOutline.style.position = 'absolute';
        boxOutline.style.left = `${left}px`;
        boxOutline.style.top = `${top}px`;
        boxOutline.style.width = `${width}px`;
        boxOutline.style.height = `${height}px`;
        boxOutline.style.border = `2px dashed ${selectedLabel.color}`;
        boxOutline.style.pointerEvents = 'none';
        boxOutline.style.zIndex = 5;
        boxOutline.dataset.annotationId = newAnnotation.id;
        annotationLayerDiv.appendChild(boxOutline);
        // Add four interactive control points
        points.forEach((pt, idx) => {
            const cp = document.createElement('div');
            cp.className = 'annotation-control-point';
            cp.style.position = 'absolute';
            cp.style.width = '10px';
            cp.style.height = '10px';
            cp.style.background = '#007bff';
            cp.style.border = '2px solid #fff';
            cp.style.borderRadius = '50%';
            cp.style.boxShadow = '0 0 2px #0006';
            cp.style.left = `${pt.x - 5}px`;
            cp.style.top = `${pt.y - 5}px`;
            cp.style.zIndex = 10;
            cp.dataset.annotationId = newAnnotation.id;
            cp.dataset.controlIdx = idx;
            cp.style.cursor = 'pointer';
            // --- Relation logic for box control points (same as text selection) ---
            cp.addEventListener('click', function(e) {
                e.stopPropagation();
                const annotationId = this.dataset.annotationId;
                const px = pt.x;
                const py = pt.y;
                if (
                    !window.selectedControlPoints ||
                    window.selectedControlPoints.length === 0 ||
                    (window.selectedControlPoints.length === 1 && window.selectedControlPoints[0].annotationId !== annotationId)
                ) {
                    this.style.outline = '2px solid #ff9800';
                    window.selectedControlPoints = window.selectedControlPoints || [];
                    window.selectedControlPoints.push({
                        annotationId,
                        x: px,
                        y: py,
                        layer: annotationLayerDiv
                    });
                }
                if (window.selectedControlPoints.length === 2) {
                    const [p1, p2] = window.selectedControlPoints;
                    const anno1 = (window.annotations || annotations || []).find(a => a.id === p1.annotationId);
                    const anno2 = (window.annotations || annotations || []).find(a => a.id === p2.annotationId);
                    if (!anno1 || !anno2) {
                        alert('Không tìm thấy annotation phù hợp!');
                    } else {
                        const relType = window.relationTypes?.[window.selectedRelationTypeIdx || 0] || {name:'relation', color:'#e91e63'};
                        const relationId = window.relations.length;
                        window.relations.push({
                            fromId: p1.annotationId,
                            fromLabel: anno1.label,
                            toId: p2.annotationId,
                            toLabel: anno2.label,
                            arrowId: `relation-arrow-${relationId}`,
                            relationType: relType.name,
                            color: relType.color
                        });
                        if (typeof renderRelations === 'function') renderRelations();
                        // Khi tạo relation cross-page, xóa mọi SVG mũi tên cũ trên annotationLayer (nếu còn)
                        document.querySelectorAll('svg.annotation-arrow-svg').forEach(svg => svg.remove());
                        // Không vẽ gì trên annotationLayer, chỉ vẽ trên overlay SVG

                    }
                    // Reset selection and outlines
                    document.querySelectorAll('.annotation-control-point').forEach(el => el.style.outline = '');
                    window.selectedControlPoints = [];
                }
            });
            annotationLayerDiv.appendChild(cp);
        });
        updateAnnotationList();
        document.querySelectorAll('.label-button.selected').forEach(btn => btn.classList.remove('selected'));
        selectedLabel = null;
        boxStart = null;
    });

    // Freehand drawing event listeners
    viewerContainer.addEventListener('mousedown', (event) => {
        if (!drawMode || event.button !== 0) return;
        const pageContainer = event.target.closest('.pageContainer');
        if (!pageContainer) return;
        event.preventDefault();
        if (!selectedLabel) {
            alert('Please select a label before drawing.');
            return;
        }
        drawingFreehand = true;
        const rect = pageContainer.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        if (!currentDrawCtx) { // Create new SVG only if not already drawing
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', `${rect.width}`);
            svg.setAttribute('height', `${rect.height}`);
            svg.style.position = 'absolute';
            svg.style.left = '0';
            svg.style.top = '0';
            svg.dataset.pageNum = pageContainer.dataset.pageNum;
            pageContainer.querySelector('.annotationLayer').appendChild(svg);
            currentDrawCtx = svg;
        }
        const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        polyline.setAttribute('fill', 'none');
        polyline.setAttribute('stroke', selectedLabel.color);
        polyline.setAttribute('stroke-width', '2');
        let points = `${x},${y}`;
        polyline.setAttribute('points', points);
        // Gán data-annotation-id tạm thời (sẽ cập nhật sau khi finalize)
        polyline.dataset.tempDraw = '1';
        currentDrawCtx.appendChild(polyline);
        currentPath.push([[x, y]]);
    });

    viewerContainer.addEventListener('mousemove', (event) => {
        if (!drawingFreehand) return;
        const pageContainer = event.target.closest('.pageContainer');
        if (!pageContainer) return;
        const rect = pageContainer.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        currentPath[currentPath.length - 1].push([x, y]);
        const polyline = currentDrawCtx.lastChild;
        polyline.setAttribute('points', currentPath[currentPath.length - 1].map(pt => pt.join(',')).join(' '));
    });

    viewerContainer.addEventListener('mouseup', (event) => {
        if (!drawingFreehand) return;
        drawingFreehand = false;
        // Do not create new annotation here
    });

    // Button to finalize drawing
    const finalizeDrawButton = document.createElement('button');
    finalizeDrawButton.id = 'finalize-draw-button';
    finalizeDrawButton.textContent = 'Finalize Drawing';
    finalizeDrawButton.style.marginLeft = '5px';
    finalizeDrawButton.style.backgroundColor = '#28a745';
    finalizeDrawButton.style.color = 'white';
    finalizeDrawButton.style.opacity = '0.6';
    controlsDiv.appendChild(finalizeDrawButton);

    finalizeDrawButton.addEventListener('click', () => {
        if (!currentDrawCtx || currentPath.length === 0) return;
        const pageContainer = currentDrawCtx.closest('.pageContainer');
        const pageNum = pageContainer ? parseInt(pageContainer.dataset.pageNum, 10) : null;
        const newAnnotation = {
            id: `anno-${Date.now()}-${Math.random().toString(16).slice(2)}`,
            type: 'draw',
            label: selectedLabel.name,
            color: selectedLabel.color,
            page: pageNum,
            path: currentPath.slice()
        };
        // Sau khi tạo annotation, gán data-annotation-id cho các polyline vừa vẽ
        if (pageContainer && currentDrawCtx) {
            Array.from(currentDrawCtx.querySelectorAll('polyline[data-temp-draw="1"]')).forEach(polyline => {
                polyline.dataset.annotationId = newAnnotation.id;
                polyline.removeAttribute('data-temp-draw');
            });
        }
        annotations.push(newAnnotation);
        updateAnnotationList();
        currentDrawCtx = null;
        currentPath = [];
        document.querySelectorAll('.label-button.selected').forEach(btn => btn.classList.remove('selected'));
        selectedLabel = null;
    });

    // Note annotation event listener
    viewerContainer.addEventListener('click', (event) => {
        if (!noteMode) return;
        const pageContainer = event.target.closest('.pageContainer');
        if (!pageContainer) return;
        event.preventDefault();
        if (!selectedLabel) {
            alert('Please select a label before adding a note.');
            return;
        }
        const rect = pageContainer.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const noteText = prompt('Enter note text:');
        if (!noteText) return;
        const pageNum = parseInt(pageContainer.dataset.pageNum, 10);
        // Calculate global Y offset for this page
        let totalHeight = 0;
        let cumulativeHeight = 0;
        const allPageContainers = document.querySelectorAll('.pageContainer');
        allPageContainers.forEach((el, idx) => {
            const h = el.offsetHeight;
            totalHeight += h;
            if (parseInt(el.dataset.pageNum, 10) < pageNum) cumulativeHeight += h;
        });
        const pageHeight = pageContainer.offsetHeight;
        const globalYOffset = totalHeight - (cumulativeHeight + pageHeight);
        const newAnnotation = {
            id: `anno-${Date.now()}-${Math.random().toString(16).slice(2)}`,
            type: 'note',
            label: selectedLabel.name,
            color: selectedLabel.color,
            page: pageNum,
            x,
            y,
            text: noteText,
            globalX: x,
            globalY: y + globalYOffset
        };
        annotations.push(newAnnotation);
        const noteDiv = document.createElement('div');
        noteDiv.className = 'annotation-note';
        noteDiv.textContent = noteText;
        noteDiv.style.left = `${x}px`;
        noteDiv.style.top = `${y}px`;
        noteDiv.style.position = 'absolute';
        noteDiv.style.backgroundColor = selectedLabel.color;
        noteDiv.style.padding = '5px';
        noteDiv.style.borderRadius = '4px';
        noteDiv.style.zIndex = '10';
        noteDiv.dataset.annotationId = newAnnotation.id;
        pageContainer.querySelector('.annotationLayer').appendChild(noteDiv);
        updateAnnotationList();
        // Do not deselect label here
    });

    // --- Core Functions ---

    // Overlay arrows for cross-page relations
    function renderCrossPageRelationArrows() {
        const overlay = document.getElementById('relation-arrow-overlay');
        if (!overlay) return;

        // Prepare defs for markers
        let defs = overlay.querySelector('defs');
        if (!defs) {
            defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            overlay.appendChild(defs);
        }

        // Clear previous markers
        defs.innerHTML = '';

        // Overlay phủ toàn bộ pdf-viewer
        const pdfViewer = document.getElementById('pdf-viewer');
        overlay.style.position = 'absolute';
        overlay.style.left = '0px';
        overlay.style.top = '0px';
        overlay.style.width = pdfViewer.offsetWidth + 'px';
        overlay.style.height = pdfViewer.scrollHeight + 'px';
        overlay.setAttribute('width', pdfViewer.offsetWidth);
        overlay.setAttribute('height', pdfViewer.scrollHeight);
        overlay.innerHTML = '';

        // Vẽ arrow cho từng relation cross-page
        (window.relations || []).forEach(rel => {
            const anno1 = (window.annotations || annotations || []).find(a => a.id === rel.fromId);
            const anno2 = (window.annotations || annotations || []).find(a => a.id === rel.toId);
            if (!anno1 || !anno2 || anno1.page === undefined || anno2.page === undefined) return;

            // Tìm DOM element của annotation
            const el1 = document.querySelector(`[data-annotation-id="${anno1.id}"]`);
            const el2 = document.querySelector(`[data-annotation-id="${anno2.id}"]`);
            if (!el1 || !el2) return;

            // Tính toán điểm neo chính xác
            const rect1 = el1.getBoundingClientRect();
            const rect2 = el2.getBoundingClientRect();
            const x1 = rect1.left + rect1.width / 2;
            const y1 = rect1.top + rect1.height / 2;
            const x2 = rect2.left + rect2.width / 2;
            const y2 = rect2.top + rect2.height / 2;

            // Tính toán tọa độ tương đối
            const overlayRect = overlay.getBoundingClientRect();
            const relativeX1 = x1 - overlayRect.left;
            const relativeY1 = y1 - overlayRect.top + window.pageYOffset;
            const relativeX2 = x2 - overlayRect.left;
            const relativeY2 = y2 - overlayRect.top + window.pageYOffset;

            // Xác định màu của relation, mặc định là hồng
            const relationColor = rel.color || '#e91e63';

            // Tạo marker riêng cho relation này
            const markerId = `arrowhead-${rel.arrowId}`;
            const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
            marker.setAttribute('id', markerId);
            marker.setAttribute('markerWidth', '10');
            marker.setAttribute('markerHeight', '7');
            marker.setAttribute('refX', '10');
            marker.setAttribute('refY', '3.5');
            marker.setAttribute('orient', 'auto');
            marker.setAttribute('markerUnits', 'strokeWidth');

            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M0,0 L10,3.5 L0,7 Z');
            path.setAttribute('fill', relationColor);
            marker.appendChild(path);

            defs.appendChild(marker);

            // Vẽ mũi tên và đầu mũi tên
            const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            
            // Đường thẳng chính
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', relativeX1);
            line.setAttribute('y1', relativeY1);
            line.setAttribute('x2', relativeX2);
            line.setAttribute('y2', relativeY2);
            line.setAttribute('stroke', relationColor);
            line.setAttribute('stroke-width', '2');
            line.setAttribute('opacity', '0.85');
            arrow.appendChild(line);

            // Vẽ tam giác ở đầu mũi tên
            const arrowhead = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
            
            // Tính toán vector đơn vị
            const dx = relativeX2 - relativeX1;
            const dy = relativeY2 - relativeY1;
            const length = Math.sqrt(dx * dx + dy * dy);
            
            // Độ dài và góc của mũi tên
            const arrowLength = 10;
            const arrowWidth = 6;
            
            // Tính toán điểm cuối và các điểm của tam giác
            const unitX = dx / length;
            const unitY = dy / length;
            
            const endX = relativeX2;
            const endY = relativeY2;
            
            const leftX = endX - unitX * arrowLength + unitY * (arrowWidth / 2);
            const leftY = endY - unitY * arrowLength - unitX * (arrowWidth / 2);
            
            const rightX = endX - unitX * arrowLength - unitY * (arrowWidth / 2);
            const rightY = endY - unitY * arrowLength + unitX * (arrowWidth / 2);

            arrowhead.setAttribute('points', `${endX},${endY} ${leftX},${leftY} ${rightX},${rightY}`);
            arrowhead.setAttribute('fill', relationColor);
            arrowhead.setAttribute('opacity', '0.85');
            arrow.appendChild(arrowhead);

            arrow.setAttribute('data-relation-id', rel.arrowId);
            overlay.appendChild(arrow);
        });

        // Append defs to overlay
        overlay.appendChild(defs);
    }

    // Luôn update overlay khi scroll/resize/renderRelations/renderPage
    window.addEventListener('resize', renderCrossPageRelationArrows);
    document.getElementById('viewerContainer').addEventListener('scroll', renderCrossPageRelationArrows);
    const _origRenderRelations = renderRelations;
    window.renderRelations = function(...args) {
        const ret = _origRenderRelations.apply(this, args);
        renderCrossPageRelationArrows();
        return ret;
    };
    const _origRenderPage = renderPage;
    window.renderPage = async function(...args) {
        const ret = await _origRenderPage.apply(this, args);
        renderCrossPageRelationArrows();
        return ret;
    };

    async function loadPdf(file) {
        console.log(`Loading PDF: ${file.name}`);
        pdfViewer.innerHTML = `<p>Loading PDF: ${file.name}... </p>`; // Clear previous content
        annotations = []; // Reset annotations
        updateAnnotationList();
        currentFileName = file.name;

        const fileReader = new FileReader();

        fileReader.onload = async function() {
            const typedarray = new Uint8Array(this.result);

            try {
                pdfViewer.innerHTML = ''; // Clear loading message
                currentPdfDoc = await pdfjsLib.getDocument({ data: typedarray }).promise;
                console.log(`PDF loaded: ${currentPdfDoc.numPages} pages`);

                // --- Tính tổng chiều cao các trang & tạo offset tổng quát ---
                window.pageHeights = [];
                let scale = 1.5;
                // Tính chiều cao từng trang
                for (let pageNum = 1; pageNum <= currentPdfDoc.numPages; pageNum++) {
                    const page = await currentPdfDoc.getPage(pageNum);
                    const viewport = page.getViewport({ scale });
                    window.pageHeights[pageNum - 1] = viewport.height;
                }
                // offsetArr: offset từ bottom tài liệu đến bottom trang hiện tại (trang cuối = 0)
                window.globalYOffsetArr = [];
                let totalDocHeight = window.pageHeights.reduce((a, b) => a + b, 0);
                window.totalDocHeight = totalDocHeight;
                let offset = 0;
                for (let pageNum = currentPdfDoc.numPages; pageNum >= 1; pageNum--) {
                    window.globalYOffsetArr[pageNum] = offset;
                    offset += window.pageHeights[pageNum - 1];
                }
                // Render all pages với offset đúng hệ Đề các
                for (let pageNum = 1; pageNum <= currentPdfDoc.numPages; pageNum++) {
                    await renderPage(pageNum, window.globalYOffsetArr[pageNum]);
                }
                pdfViewer.removeEventListener('mouseup', handleTextSelection); // Remove old listener if any
                pdfViewer.addEventListener('mouseup', handleTextSelection); // Add listener after rendering

            } catch (error) {
                console.error('Error loading/parsing PDF:', error);
                pdfViewer.innerHTML = `<p>Error loading PDF: ${error.message}</p>`;
                currentPdfDoc = null;
                currentFileName = null;
            }
        };

        fileReader.onerror = function() {
            console.error('Error reading file:', fileReader.error);
            pdfViewer.innerHTML = `<p>Error reading file.</p>`;
            currentPdfDoc = null;
            currentFileName = null;
        }

        fileReader.readAsArrayBuffer(file);
    }

    async function renderPage(pageNum, globalYOffset = 0) {
        if (!currentPdfDoc) return;

        try {
            const page = await currentPdfDoc.getPage(pageNum);
            const scale = 1.5; // Adjust scale as needed
            const viewport = page.getViewport({ scale });

            // Prepare canvas element
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            canvas.dataset.pageNum = pageNum; // Store page number

            // === Add SVG coordinate grid overlay (hệ tổng quát) ===
            const gridStep = 50;
            const svgNS = "http://www.w3.org/2000/svg";
            const gridSvg = document.createElementNS(svgNS, "svg");
            gridSvg.setAttribute("width", canvas.width);
            gridSvg.setAttribute("height", canvas.height);
            gridSvg.style.position = "absolute";
            gridSvg.style.left = "0";
            gridSvg.style.top = "0";
            gridSvg.style.pointerEvents = "none";
            gridSvg.style.zIndex = "1";
            // Draw vertical grid lines
            for (let x = 0; x <= canvas.width; x += gridStep) {
                const line = document.createElementNS(svgNS, "line");
                line.setAttribute("x1", x);
                line.setAttribute("y1", 0);
                line.setAttribute("x2", x);
                line.setAttribute("y2", canvas.height);
                line.setAttribute("stroke", "#cccccc");
                line.setAttribute("stroke-width", "0.7");
                // gridSvg.appendChild(line); // Ẩn lưới dọc trên web
            }
            // Draw horizontal grid lines và nhãn y tổng quát (gốc ở dưới cùng tài liệu)
            for (let y = 0; y <= canvas.height; y += gridStep) {
                const ySVG = canvas.height - y;
                // Gốc (0,0) ở bottom-left của trang cuối cùng, y tăng lên trên toàn bộ tài liệu
                const globalY = globalYOffset + y;
                const line = document.createElementNS(svgNS, "line");
                line.setAttribute("x1", 0);
                line.setAttribute("y1", ySVG);
                line.setAttribute("x2", canvas.width);
                line.setAttribute("y2", ySVG);
                line.setAttribute("stroke", "#cccccc");
                line.setAttribute("stroke-width", "0.7");
                // gridSvg.appendChild(line); // Ẩn lưới dọc trên web
                // Y label tại (0, globalY)
                const label = document.createElementNS(svgNS, "text");
                label.setAttribute("x", 2);
                label.setAttribute("y", ySVG - 2);
                label.setAttribute("font-size", "10");
                label.setAttribute("fill", "#888888");
                label.setAttribute("opacity", "0.7");
                label.textContent = `(0,${globalY})`;
                // gridSvg.appendChild(label); // Ẩn nhãn lưới ngang trên web
            }
            // Draw intersection labels (x, globalY)
            for (let x = 0; x <= canvas.width; x += gridStep) {
                for (let y = 0; y <= canvas.height; y += gridStep) {
                    const ySVG = canvas.height - y;
                    // Gốc (0,0) ở bottom-left của trang cuối cùng, y tăng lên trên toàn bộ tài liệu
                    const globalY = globalYOffset + y;
                    const label = document.createElementNS(svgNS, "text");
                    label.setAttribute("x", x + 2);
                    label.setAttribute("y", ySVG - 2);
                    label.setAttribute("font-size", "10");
                    label.setAttribute("fill", "#888888");
                    label.setAttribute("opacity", "0.5");
                    label.textContent = `(${x},${globalY})`;
                    // gridSvg.appendChild(label); // Ẩn nhãn lưới ngang trên web
                }
            }
            // === End SVG grid overlay ===

            // Prepare div for text layer
            const textLayerDiv = document.createElement('div');
            textLayerDiv.className = 'textLayer';
            textLayerDiv.style.width = `${viewport.width}px`;
            textLayerDiv.style.height = `${viewport.height}px`;
            textLayerDiv.dataset.pageNum = pageNum;

            // Prepare div for annotation layer
            const annotationLayerDiv = document.createElement('div');
            annotationLayerDiv.className = 'annotationLayer';
            annotationLayerDiv.style.width = `${viewport.width}px`;
            annotationLayerDiv.style.height = `${viewport.height}px`;
            annotationLayerDiv.dataset.pageNum = pageNum;

            // Create a container for canvas and text layer to manage positioning
            const pageContainer = document.createElement('div');
            pageContainer.classList.add('pageContainer'); // Add a class for easier selection
            pageContainer.dataset.pageNum = pageNum; // Add page number data attribute
            pageContainer.style.position = 'relative'; // Needed for absolute positioning of textLayer
            pageContainer.style.width = `${viewport.width}px`;
            pageContainer.style.height = `${viewport.height}px`;
            pageContainer.style.margin = '10px auto'; // Center page container

            // Add elements to the page container
            pageContainer.appendChild(canvas);
            pageContainer.appendChild(gridSvg); // Add SVG grid overlay above canvas
            pageContainer.appendChild(textLayerDiv);
            pageContainer.appendChild(annotationLayerDiv); // Add the annotation layer
            pdfViewer.appendChild(pageContainer);

            // Render PDF page into canvas context
            const renderContext = {
                canvasContext: context,
                viewport: viewport
            };
            await page.render(renderContext).promise;
            console.log(`Page ${pageNum} rendered to canvas`);

            // Render text layer
            const textContent = await page.getTextContent();
            await pdfjsLib.renderTextLayer({
                textContent: textContent,
                container: textLayerDiv,
                viewport: viewport,
                textDivs: [] // Pass empty array for default behavior
            }).promise;
            console.log(`Page ${pageNum} text layer rendered`);

        } catch (error) {
            console.error(`Error rendering page ${pageNum}:`, error);
             // Optionally add error message to the viewer for the specific page
            const errorDiv = document.createElement('div');
            errorDiv.textContent = `Error rendering page ${pageNum}.`;
            errorDiv.style.color = 'red';
            errorDiv.style.textAlign = 'center';
            pdfViewer.appendChild(errorDiv);
        }
    }

    // New function for the general click listener on pdfViewer
    function handlePdfViewerClick(event) {
         console.log('General click event detected on pdfViewer.'); // Log general click event
         // Add any other logic needed for general clicks on the viewer area here
         // e.g., clearing selection if clicking outside text
    }

    function handleTextSelection(event) {
        console.log('handleTextSelection called.'); // Log at the start of the function
        console.log('Mouseup event target:', event.target); // Log the event target
        // Only proceed if the selection happened within a textLayer element
        // The event.target will be one of the span elements inside the textLayer
        if (!event.target.closest('.textLayer')) {
             selectedTextInfo = null;
             console.log('Mouseup was not within a textLayer.'); // Log if not in textLayer
             return;
        }

        const selection = window.getSelection();
        if (!selection.rangeCount || selection.isCollapsed) {
            selectedTextInfo = null;
            console.log("Selection cleared or invalid (collapsed or no range)."); // Log if selection is invalid
            return;
        }

        const selectedText = selection.toString().trim();
        if (selectedText.length > 0) {
            console.log(`Text selected: "${selectedText}"`); // Log the selected text

            // --- Attempt to get position/page info (Basic) ---
            let pageNum = null;
            let range = selection.getRangeAt(0);
            let startNode = range.startContainer;
            let endNode = range.endContainer;

            // Find the parent textLayer div to get the page number
            let startLayer = startNode.nodeType === Node.TEXT_NODE ? startNode.parentElement.closest('.textLayer') : startNode.closest('.textLayer');
            let endLayer = endNode.nodeType === Node.TEXT_NODE ? endNode.parentElement.closest('.textLayer') : endNode.closest('.textLayer');

            // Basic check: ensure selection is within a single page's text layer
            if (startLayer && endLayer && startLayer === endLayer && startLayer.dataset.pageNum) {
                 pageNum = parseInt(startLayer.dataset.pageNum, 10);
                 console.log(`Selected text is on page: ${pageNum}`);
                 // TODO: Getting accurate bounding boxes (rects) requires more complex calculation
                 // involving the viewport and the text layer structure. This is non-trivial.
                 // For now, we'll store the text and page number.
                 selectedTextInfo = {
                     text: selectedText,
                     page: pageNum,
                     range: range // Store the range object
                 };
                 // Temporarily highlight the selection
                 highlightSelectionTemporarily(range, pageNum);
            } else {
                 console.warn("Selection spans multiple pages or is outside a text layer. Cannot determine page number accurately.");
                 // Fallback: Store only text if page cannot be determined reliably
                 selectedTextInfo = {
                     text: selectedText,
                     page: null, // Indicate unknown page
                     range: range // Store the range object even if page is null
                 };
                 // Cannot highlight temporarily if page is unknown
            }
             // --- End Position Info Attempt ---


            // If a label is already selected, apply it immediately
            if (selectedLabel && selectedTextInfo && selectedTextInfo.page !== null) { // Ensure selectedTextInfo was successfully created and page is known
                applyLabel(selectedTextInfo, selectedLabel, selectedTextInfo.range); // Pass the range
                selectedTextInfo = null; // Reset selection info
                 // Clear the browser's text selection visually here
                 window.getSelection().removeAllRanges();
            } else if (selectedTextInfo && selectedTextInfo.page !== null) {
                console.log("Text selected, waiting for label selection.");
                // Temporary highlighting is already done above
            } else {
                 // If selectedTextInfo couldn't be determined (e.g., cross-page selection) or page is null
                 console.log("Selection invalid for labeling or page unknown.");
                 selectedTextInfo = null;
                 window.getSelection().removeAllRanges();
                 removeTemporaryHighlights(); // Ensure highlights are removed if selection is invalid
            }

        } else {
            selectedTextInfo = null;
            console.log("Selected text is empty.");
            removeTemporaryHighlights(); // Remove highlights if selection becomes empty
        }
    }

    // Function to temporarily highlight the current text selection
    function highlightSelectionTemporarily(range, pageNum) {
        console.log(`Temporarily highlighting selection on page ${pageNum}`);
        removeTemporaryHighlights(); // Remove any existing temporary highlights first

        if (!range || !pageNum) {
            console.warn("Cannot temporarily highlight: Missing range or page number.");
            return;
        }

        const annotationLayerDiv = pdfViewer.querySelector(`.annotationLayer[data-page-num="${pageNum}"]`);
        const textLayerDiv = pdfViewer.querySelector(`.textLayer[data-page-num="${pageNum}"]`);

        if (!annotationLayerDiv || !textLayerDiv) {
            console.warn(`Annotation or text layer for page ${pageNum} not found for temporary highlight.`);
            return;
        }

        const clientRects = range.getClientRects();
        const textLayerRect = textLayerDiv.getBoundingClientRect();

        for (let i = 0; i < clientRects.length; i++) {
            const rect = clientRects[i];
            if (rect.width === 0 || rect.height === 0) continue;

            const top = rect.top - textLayerRect.top;
            const left = rect.left - textLayerRect.left;
            const width = rect.width;
            const height = rect.height;

            const highlightDiv = document.createElement('div');
            highlightDiv.classList.add('temporary-highlight'); // Use a specific class
            highlightDiv.style.position = 'absolute';
            highlightDiv.style.top = `${top}px`;
            highlightDiv.style.left = `${left}px`;
            highlightDiv.style.width = `${width}px`;
            highlightDiv.style.height = `${height}px`;
            highlightDiv.style.backgroundColor = 'rgba(173, 216, 230, 0.5)'; // Light blue with opacity
            highlightDiv.style.opacity = 0.5;
            // pointer-events: none is set on the annotationLayer

            annotationLayerDiv.appendChild(highlightDiv);
        }
        console.log(`Added ${clientRects.length} temporary highlight divs.`);
    }

    // Function to remove all temporary highlights
    function removeTemporaryHighlights() {
        console.log('Removing temporary highlights.');
        const temporaryHighlights = pdfViewer.querySelectorAll('.temporary-highlight');
        temporaryHighlights.forEach(highlight => {
            highlight.remove();
        });
        console.log(`Removed ${temporaryHighlights.length} temporary highlights.`);
    }

    function applyLabel(textInfo, label, range) { // Accept the range parameter
        // Remove any temporary highlights before applying the permanent one
        removeTemporaryHighlights();

        if (!textInfo || !label || !textInfo.text || !range) return; // Ensure we have valid info including range

        console.log(`Applying label "${label.name}" to text "${textInfo.text}" on page ${textInfo.page || 'unknown'}`);

        const newAnnotation = {
            id: `anno-${Date.now()}-${Math.random().toString(16).slice(2)}`, // Simple unique ID
            text: textInfo.text,
            label: label.name,
            color: label.color,
            page: textInfo.page, // Store page number if available
            rects: [] // Initialize an empty array to store highlight rectangles
        };

        // Highlight the annotation and get the calculated rectangles
        const highlightRects = highlightAnnotationInViewer(newAnnotation, range);
        
        // Tính toán globalX và globalY cho mỗi rectangle
        const textLayer = document.querySelector('.textLayer');
        const textLayerRect = textLayer.getBoundingClientRect();
        
        newAnnotation.rects = highlightRects.map(rect => {
            // Tính toán globalX và globalY dựa trên vị trí của textLayer và rectangle
            const globalX = rect.left + textLayerRect.left;
            const globalY = rect.top + textLayerRect.top + window.globalYOffsetArr[textInfo.page - 1];
            
            return {
                ...rect

            };
        });

        // Calculate globalRects using new formula with globalX and globalY
        try {
            const pageContainer = document.querySelector(`.pageContainer[data-page-num="${textInfo.page}"]`);
            const pageHeight = pageContainer.offsetHeight;
            const pageNum = parseInt(textInfo.page, 10);
            const globalYOffset = window.globalYOffsetArr[pageNum] || 0;
            newAnnotation.globalRects = highlightRects.map(r => ({
                globalX: r.left,
                globalY: globalYOffset + (pageHeight - r.top)
            }));
        } catch (e) {
            newAnnotation.globalRects = [];
        }

        annotations.push(newAnnotation);

        console.log('Annotation added, attempting to update annotation list.'); // Log before calling updateAnnotationList
        updateAnnotationList();

        // Deselect label button after applying
        document.querySelectorAll('.label-button.selected').forEach(btn => btn.classList.remove('selected'));
        selectedLabel = null;
    }

    function updateAnnotationList() {
        console.log('Entering updateAnnotationList function.'); // Log at the start of the function
        annotationList.innerHTML = ''; // Clear existing list
        annotations.forEach(anno => {
            const li = document.createElement('li');
            const pageText = anno.page ? ` (Page ${anno.page})` : '';
            if (anno.type === 'box') {
                li.textContent = `[${anno.label}] Bounding Box${pageText}`;
            } else if (anno.type === 'draw') {
                li.textContent = `[${anno.label}] Freehand Drawing${pageText}`;
            } else if (anno.type === 'note') {
                li.textContent = `[${anno.label}] Note: ${anno.text}${pageText}`;
            } else {
                li.textContent = `[${anno.label}] ${anno.text}${pageText}`;
            }
            li.style.borderLeft = `5px solid ${anno.color || '#ccc'}`;
            li.dataset.annotationId = anno.id; // Store annotation ID
            li.style.cursor = 'pointer'; // Indicate clickable
            li.title = 'Left-click to jump to highlight, Right-click for options'; // Update tooltip

            console.log(`Created list item element for annotation ID: ${anno.id}`, li); // Log the created element BEFORE appending

            // Removed individual click listener here, will use event delegation below
            annotationList.appendChild(li);
            console.log(`Appended list item for annotation ID: ${anno.id}`); // Log after appending

            // --- TEMPORARY: Add direct click listener for testing ---
            li.addEventListener('click', (e) => {
                console.log(`Direct click listener fired for list item ID: ${anno.id}`);
                // Prevent the event from potentially being caught by the delegated listener (if it were working)
                // e.stopPropagation();
            });
            // --- END TEMPORARY ---
        });
    }

    // New event listener for annotation list items (using event delegation)
    annotationList.addEventListener('click', (event) => {
        console.log('Click event received on annotationList (delegated listener).'); // Updated log
        console.log('Annotation list item clicked.'); // Log click event
        const listItem = event.target.closest('li[data-annotation-id]');
        if (!listItem) {
            console.log('Click was not on an annotation list item.');
            return; // Not an annotation list item
        }

        const annotationId = listItem.dataset.annotationId;
        console.log(`Clicked annotation list item with ID: ${annotationId}`);
        const annotation = annotations.find(anno => anno.id === annotationId);

        if (annotation && annotation.page) { // Check if page number is available
            console.log(`Annotation data found for ID ${annotationId}. Page: ${annotation.page}. Attempting to scroll.`);
            // Left-click: Scroll to the annotation's page
            // Find the corresponding page container
            const pageContainer = pdfViewer.querySelector(`.pageContainer[data-page-num="${annotation.page}"]`);
            if (pageContainer) {
                console.log(`Page container found for page ${annotation.page}. Scrolling into view.`);
                // Use scrollIntoView for simpler and more reliable scrolling
                pageContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
                console.log(`Scrolled to annotation ID: ${annotationId} on page ${annotation.page}`);

                // Optional: Attempt to scroll to the specific highlight rect if rects are stored
                if (annotation.rects && annotation.rects.length > 0) {
                    // Find the first highlight element for this annotation on this page
                    const firstHighlight = pageContainer.querySelector(`.annotation-highlight[data-annotation-id="${annotationId}"]`);
                    if (firstHighlight) {
                        console.log(`Found first highlight for annotation ID ${annotationId}. Scrolling highlight into view.`);
                        firstHighlight.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    } else {
                        console.warn(`First highlight element not found for annotation ID ${annotationId} on page ${annotation.page}.`);
                    }
                } else {
                    console.log(`No rects stored for annotation ID ${annotationId}. Scrolling only to page.`);
                }

            } else {
                 console.warn(`Page container for page ${annotation.page} not found.`);
            }
        } else {
             console.warn(`Annotation data or page number missing for ID: ${annotationId}. Cannot scroll.`);
        }
    });

    // New context menu listener for annotation list items
    annotationList.addEventListener('contextmenu', (event) => {
        console.log('Annotation list context menu event.'); // Log context menu event
        const listItem = event.target.closest('li[data-annotation-id]');
        if (!listItem) {
            console.log('Context menu click was not on an annotation list item.');
            // Hide context menu if right-clicked elsewhere in the list
            annotationContextMenu.style.display = 'none';
            clickedAnnotationId = null;
            return;
        }

        event.preventDefault(); // Prevent default browser context menu
        clickedAnnotationId = listItem.dataset.annotationId; // Store the annotation ID
        console.log(`Right-clicked annotation list item with ID: ${clickedAnnotationId}. Showing context menu.`);

        // Position and show the custom context menu
        annotationContextMenu.style.top = `${event.clientY}px`;
        annotationContextMenu.style.left = `${event.clientX}px`;
        annotationContextMenu.style.display = 'block';
        console.log(`Context menu shown for annotation list item ID: ${clickedAnnotationId}`);
    });

    function removeAnnotation(annotationId) {
        console.log(`Attempting to remove annotation with ID: ${annotationId}`);

        // Find the index of the annotation to remove
        const index = annotations.findIndex(anno => anno.id === annotationId);

        if (index > -1) {
            const removedAnnotation = annotations.splice(index, 1)[0]; // Remove from array
            console.log(`Removed annotation from array:`, removedAnnotation);

            // Remove the visual highlights from the viewer
            removeHighlightFromViewer(annotationId);

            // Remove control points associated with this annotation
            document.querySelectorAll(`.annotation-control-point[data-annotation-id="${annotationId}"]`).forEach(cp => {
                cp.remove();
                console.log(`Removed control point for annotation ID ${annotationId}`);
            });

            // Remove any box outlines or fills associated with this annotation
            document.querySelectorAll(`[data-annotation-id="${annotationId}"]`).forEach(el => {
                // Only remove if it's a box fill or outline (not highlight or control point, which are handled above)
                if (
                    el.classList.contains('box-outline') ||
                    el.classList.contains('box-fill') ||
                    el.className === '' // fallback for elements with no class
                ) {
                    el.remove();
                    console.log(`Removed box outline/fill for annotation ID ${annotationId}`);
                }
            });

            // Remove SVG/polyline for draw annotation
            document.querySelectorAll(`svg polyline[data-annotation-id="${annotationId}"]`).forEach(polyline => {
                polyline.remove();
                console.log(`Removed polyline for draw annotation ID ${annotationId}`);
            });
            // Remove empty SVGs (không còn polyline con nào), nhưng KHÔNG xóa SVG dùng cho mũi tên cross-page
            document.querySelectorAll('svg').forEach(svg => {
                if (
                    !svg.querySelector('polyline') &&
                    !svg.classList.contains('annotation-arrow-svg') &&
                    svg.id !== 'relation-arrow-overlay'
                ) {
                    svg.remove();
                }
            });
            // Remove note divs
            document.querySelectorAll(`.annotation-note[data-annotation-id="${annotationId}"]`).forEach(noteDiv => {
                noteDiv.remove();
                console.log(`Removed note div for annotation ID ${annotationId}`);
            });

            // Update the annotation list displayed in the sidebar
            updateAnnotationList();

            // Vẽ lại mũi tên cross page nếu có hàm
            if (typeof renderCrossPageRelationArrows === 'function') {
                renderCrossPageRelationArrows();
            }

            console.log(`Annotation ${annotationId} removed.`);
        } else {
            console.warn(`Annotation with ID ${annotationId} not found.`);
        }
    }

    function changeAnnotationLabel(annotationId, newLabel) {
        console.log(`Attempting to change label for annotation ID: ${annotationId} to "${newLabel.name}"`);

        const annotation = annotations.find(anno => anno.id === annotationId);

        if (annotation) {
            console.log(`Found annotation with ID ${annotationId}. Updating label and color.`);
            // Update the annotation object
            annotation.label = newLabel.name;
            annotation.color = newLabel.color;
            console.log(`Annotation ${annotationId} updated:`, annotation);

            // Update the visual highlights in the viewer
            // This is a bit tricky. We need to find the original range or re-calculate it.
            // For simplicity now, we'll just update the color of existing highlights.
            // A more robust solution might involve storing the range or rects with the annotation.
            const highlightsToUpdate = pdfViewer.querySelectorAll(`.annotation-highlight[data-annotation-id="${annotationId}"]`);
            highlightsToUpdate.forEach(highlight => {
                highlight.style.backgroundColor = newLabel.color || 'rgba(255, 255, 0, 0.3)';
                console.log(`Updated highlight color for annotation ID ${annotationId}`);
            });

            // Update the annotation list displayed in the sidebar
            updateAnnotationList();

            console.log(`Label for annotation ${annotationId} changed.`);
        } else {
            console.warn(`Annotation with ID ${annotationId} not found for label change.`);
        }
    }

    function highlightAnnotationInViewer(annotation, range) { // Accept the range parameter
        console.log(`Highlighting annotation ID ${annotation.id} ("${annotation.text}") on page ${annotation.page}`);

        if (!annotation.page || !range) {
            console.warn("Cannot highlight annotation: Missing page number or selection range.");
            return []; // Return empty array if cannot highlight
        }

        const annotationLayerDiv = pdfViewer.querySelector(`.annotationLayer[data-page-num="${annotation.page}"]`);
        const textLayerDiv = pdfViewer.querySelector(`.textLayer[data-page-num="${annotation.page}"]`);

        if (!annotationLayerDiv || !textLayerDiv) {
            console.warn(`Annotation or text layer for page ${annotation.page} not found.`);
            return []; // Return empty array if layers not found
        }

        // Get bounding rectangles for the selected range relative to the viewport
        const clientRects = range.getClientRects();
        console.log(`Found ${clientRects.length} clientRects for the selection range.`); // Log the number of rects

        // Get the offset of the text layer relative to the viewport
        const textLayerRect = textLayerDiv.getBoundingClientRect();
        console.log('Text layer bounding rect:', textLayerRect); // Log text layer rect

        const calculatedRects = []; // Array to store calculated rectangles

        // Create highlight divs for each rectangle
        for (let i = 0; i < clientRects.length; i++) {
            const rect = clientRects[i];
            console.log(`Processing clientRect ${i}:`, rect); // Log each client rect

            // Calculate position relative to the text layer (which is positioned absolutely within pageContainer)
            const top = rect.top - textLayerRect.top;
            const left = rect.left - textLayerRect.left;
            const width = rect.width;
            const height = rect.height;

            console.log(`Calculated position/size relative to text layer: top=${top}, left=${left}, width=${width}, height=${height}`); // Log calculated values

            if (width === 0 || height === 0) {
                console.warn(`Skipping empty rectangle ${i}.`); // Log skipping empty rect
                continue; // Skip empty rectangles
            }

            // Store the calculated rectangle
            calculatedRects.push({ top, left, width, height });

            const highlightDiv = document.createElement('div');
            highlightDiv.classList.add('annotation-highlight'); // Add a class for styling
            highlightDiv.style.position = 'absolute';
            highlightDiv.style.top = `${top}px`;
            highlightDiv.style.left = `${left}px`;
            highlightDiv.style.width = `${width}px`;
            highlightDiv.style.height = `${height}px`;
            highlightDiv.style.backgroundColor = annotation.color || 'rgba(255, 255, 0, 0.3)'; // Use label color or default yellow
            highlightDiv.style.opacity = 0.5; // Make it semi-transparent
            // pointer-events: none is set on the annotationLayer, so no need here

            // Store annotation ID on the highlight div for potential future interaction (e.g., deletion)
            highlightDiv.dataset.annotationId = annotation.id;

            annotationLayerDiv.appendChild(highlightDiv);
            console.log(`Created highlight div for rect ${i} on page ${annotation.page}`);
        }

        // Sau khi đã có calculatedRects, tính bounding box ngoài cùng
        if (calculatedRects.length > 0) {
            let minLeft = calculatedRects[0].left;
            let minTop = calculatedRects[0].top;
            let maxRight = calculatedRects[0].left + calculatedRects[0].width;
            let maxBottom = calculatedRects[0].top + calculatedRects[0].height;
            for (let rect of calculatedRects) {
                minLeft = Math.min(minLeft, rect.left);
                minTop = Math.min(minTop, rect.top);
                maxRight = Math.max(maxRight, rect.left + rect.width);
                maxBottom = Math.max(maxBottom, rect.top + rect.height);
            }
            // 4 góc: trên trái, trên phải, dưới trái, dưới phải
            const points = [
                {x: minLeft, y: minTop},
                {x: maxRight, y: minTop},
                {x: minLeft, y: maxBottom},
                {x: maxRight, y: maxBottom},
            ];
            // --- INTERACTIVE CONTROL POINT LOGIC ---
            if (!window.selectedControlPoints) window.selectedControlPoints = [];
            for (let pt of points) {
                const cp = document.createElement('div');
                cp.className = 'annotation-control-point';
                cp.style.position = 'absolute';
                cp.style.width = '10px';
                cp.style.height = '10px';
                cp.style.background = '#007bff';
                cp.style.border = '2px solid #fff';
                cp.style.borderRadius = '50%';
                cp.style.boxShadow = '0 0 2px #0006';
                cp.style.left = `${pt.x - 5}px`;
                cp.style.top = `${pt.y - 5}px`;
                cp.style.zIndex = 10;
                cp.dataset.annotationId = annotation.id;
                cp.style.cursor = 'pointer';
                // Thêm sự kiện click cho control point
                cp.addEventListener('click', function(e) {
                    e.stopPropagation();
                    const annotationId = this.dataset.annotationId;
                    // Lấy vị trí tuyệt đối trên trang (so với annotationLayerDiv)
                    const bbox = annotationLayerDiv.getBoundingClientRect();
                    const px = pt.x;
                    const py = pt.y;
                    // Chỉ chọn nếu chưa chọn hoặc khác annotationId
                    if (
                        window.selectedControlPoints.length === 0 ||
                        (window.selectedControlPoints.length === 1 && window.selectedControlPoints[0].annotationId !== annotationId)
                    ) {
                        this.style.outline = '2px solid #ff9800';
                        window.selectedControlPoints.push({
                            annotationId,
                            x: px,
                            y: py,
                            layer: annotationLayerDiv
                        });
                    }
                    // Nếu đã chọn đủ 2 điểm từ 2 annotation khác nhau
                    if (window.selectedControlPoints.length === 2) {
                        const [p1, p2] = window.selectedControlPoints;
                        // Tìm annotation đầu/cuối
                        const anno1 = (window.annotations || annotations || []).find(a => a.id === p1.annotationId);
                        const anno2 = (window.annotations || annotations || []).find(a => a.id === p2.annotationId);
                        if (!anno1 || !anno2) {
                            alert('Không tìm thấy annotation phù hợp!');
                        } else {
                            // Lấy relation-type đang chọn
                            const relType = window.relationTypes?.[window.selectedRelationTypeIdx || 0] || {name:'relation', color:'#e91e63'};
                            // Lưu relation và vẽ arrow SVG (gán id cho arrow SVG)
                            const relationId = window.relations.length;
                            window.relations.push({
                                fromId: p1.annotationId,
                                fromLabel: anno1.label,
                                toId: p2.annotationId,
                                toLabel: anno2.label,
                                relationType: relType.name,
                                color: relType.color
                            });
                            if (typeof renderRelations === 'function') renderRelations();
                        }
                        // Reset chọn và outline
                        document.querySelectorAll('.annotation-control-point').forEach(el => el.style.outline = '');
                        window.selectedControlPoints = [];
                    }
                });
                annotationLayerDiv.appendChild(cp);
            }
        }

        return calculatedRects; // Return the array of calculated rectangles
    }

    // Function to remove highlights from the viewer based on annotation ID
    function removeHighlightFromViewer(annotationId) {
        console.log(`Removing highlights for annotation ID: ${annotationId}`);
        const highlightsToRemove = pdfViewer.querySelectorAll(`.annotation-highlight[data-annotation-id="${annotationId}"]`);
        highlightsToRemove.forEach(highlight => {
            highlight.remove();
            console.log(`Removed highlight element for annotation ID ${annotationId}`);
        });
    }

    // function calculateRects(range, textLayer, pageNum) {
    //     // Placeholder for complex logic to calculate PDF-relative coordinates
    //     // Needs viewport info and understanding of text layer structure.
    //     return [];
    // }

    // --- Context Menu Logic ---
    const annotationContextMenu = document.getElementById('annotation-context-menu');
    let clickedAnnotationId = null; // To store the ID of the annotation right-clicked

    // Prevent default context menu on annotation highlights and show custom one
    pdfViewer.addEventListener('contextmenu', (event) => {
        const highlight = event.target.closest('.annotation-highlight');
        if (highlight) {
            event.preventDefault(); // Prevent default browser context menu
            clickedAnnotationId = highlight.dataset.annotationId; // Store the annotation ID

            // Position and show the custom context menu
            annotationContextMenu.style.top = `${event.clientY}px`;
            annotationContextMenu.style.left = `${event.clientX}px`;
            annotationContextMenu.style.display = 'block';
            console.log(`Context menu shown for annotation ID: ${clickedAnnotationId}`);
        } else {
            // Hide context menu if right-clicked elsewhere in the viewer container
            annotationContextMenu.style.display = 'none';
            clickedAnnotationId = null;
        }
    });

    // Hide context menu when clicking anywhere else on the document
    document.addEventListener('click', (event) => {
        // Check if the click was outside the context menu
        if (!annotationContextMenu.contains(event.target)) {
            annotationContextMenu.style.display = 'none';
            clickedAnnotationId = null;
        }
    });

    // Handle clicks on the context menu items
    annotationContextMenu.addEventListener('click', (event) => {
        const menuItem = event.target.closest('li');
        if (menuItem && clickedAnnotationId) {
            const action = menuItem.dataset.action;
            console.log(`Context menu action: ${action} for annotation ID: ${clickedAnnotationId}`);

            if (action === 'remove') {
                removeAnnotation(clickedAnnotationId);
            } else if (action === 'change-label') {
                console.log(`Change label action clicked for ID: ${clickedAnnotationId}`);
                changingAnnotationId = clickedAnnotationId; // Enter change label mode
                alert(`Select a new label from the sidebar for annotation ID: ${clickedAnnotationId}`); // Inform user
                // Optionally add visual feedback to the annotation being changed
            }

            // Hide the menu after an action is performed
            annotationContextMenu.style.display = 'none';
            clickedAnnotationId = null;
        }
    });

    // --- New Label Context Menu Logic ---
    const labelContextMenu = document.getElementById('label-context-menu');
    let clickedLabelName = null; // To store the name of the label button right-clicked

    // Prevent default context menu on label buttons and show custom one
    labelList.addEventListener('contextmenu', (event) => {
        const labelButton = event.target.closest('.label-button');
        if (labelButton) {
            event.preventDefault(); // Prevent default browser context menu
            clickedLabelName = labelButton.dataset.label; // Store the label name

            // Position and show the custom context menu
            labelContextMenu.style.top = `${event.clientY}px`;
            labelContextMenu.style.left = `${event.clientX}px`;
            labelContextMenu.style.display = 'block';
            console.log(`Label context menu shown for label: ${clickedLabelName}`);
        } else {
            // Hide context menu if right-clicked elsewhere in the label list
            labelContextMenu.style.display = 'none';
            clickedLabelName = null;
        }
    });

    // Hide context menu when clicking anywhere else on the document
    document.addEventListener('click', (event) => {
        // Check if the click was outside the context menu
        if (!labelContextMenu.contains(event.target) && !annotationContextMenu.contains(event.target)) {
            labelContextMenu.style.display = 'none';
            clickedLabelName = null;
            // Also hide annotation context menu if open
            annotationContextMenu.style.display = 'none';
            clickedAnnotationId = null;
        }
    });

    // Handle clicks on the label context menu items
    labelContextMenu.addEventListener('click', (event) => {
        const menuItem = event.target.closest('li');
        if (menuItem && clickedLabelName) {
            const action = menuItem.dataset.action;
            console.log(`Label context menu action: ${action} for label: ${clickedLabelName}`);

            if (action === 'delete') {
                deleteLabel(clickedLabelName);
            } else if (action === 'rename') {
                renameLabel(clickedLabelName);
            }

            // Hide the menu after an action is performed
            labelContextMenu.style.display = 'none';
            clickedLabelName = null;
        }
    });

    // --- Placeholder Functions for Label Management ---

    function deleteLabel(labelName) {
        console.log(`Attempting to delete label: ${labelName}`);

        // Find and remove the label button from the sidebar
        const labelButton = labelList.querySelector(`.label-button[data-label="${labelName}"]`);
        if (labelButton) {
            labelButton.remove();
            console.log(`Removed label button for "${labelName}".`);
        } else {
            console.warn(`Label button for "${labelName}" not found.`);
        }

        // Find and remove annotations with this label
        const annotationsToRemove = annotations.filter(anno => anno.label === labelName);
        annotationsToRemove.forEach(anno => {
            removeAnnotation(anno.id); // Use the existing removeAnnotation function
        });

        console.log(`Deleted label "${labelName}" and associated annotations.`);
        // No need to call updateAnnotationList here, removeAnnotation already does it.
    }

    function renameLabel(labelName) {
        console.log(`Attempting to rename label: ${labelName}`);

        const newName = prompt(`Enter new name for label "${labelName}":`, labelName);
        if (!newName || newName.trim() === '' || newName.trim() === labelName) {
            console.log("Label rename cancelled or name is the same.");
            return; // User cancelled or entered the same name
        }

        const newColor = prompt(`Enter new color (e.g., #RRGGBB or color name) for label "${newName}":`, getLabelColor(labelName));
        // If user cancels color prompt, keep the old color. If they enter an invalid color, the browser might default it.

        const trimmedNewName = newName.trim();

        // Find the label button and update it
        const labelButton = labelList.querySelector(`.label-button[data-label="${labelName}"]`);
        if (labelButton) {
            labelButton.dataset.label = trimmedNewName; // Update data attribute
            labelButton.textContent = trimmedNewName; // Update button text
            if (newColor !== null) { // Only update color if user didn't cancel the color prompt
                 labelButton.style.backgroundColor = newColor; // Update button color
            }
            console.log(`Updated label button for "${labelName}" to "${trimmedNewName}".`);
        } else {
            console.warn(`Label button for "${labelName}" not found.`);
        }

        // Update existing annotations with the old label name
        annotations.forEach(anno => {
            if (anno.label === labelName) {
                anno.label = trimmedNewName; // Update label name in annotation object
                 if (newColor !== null) { // Only update color if user didn't cancel the color prompt
                    anno.color = newColor; // Update color in annotation object
                 }

                // Update the visual highlights in the viewer
                const highlightsToUpdate = pdfViewer.querySelectorAll(`.annotation-highlight[data-annotation-id="${anno.id}"]`);
                highlightsToUpdate.forEach(highlight => {
                     if (newColor !== null) { // Only update color if user didn't cancel the color prompt
                        highlight.style.backgroundColor = newColor || 'rgba(255, 255, 0, 0.3)';
                     }
                });
            }
        });

        // Update the annotation list displayed in the sidebar
        updateAnnotationList();

        console.log(`Label "${labelName}" renamed to "${trimmedNewName}".`);
    }

    // Helper function to get the current color of a label button
    function getLabelColor(labelName) {
        const labelButton = labelList.querySelector(`.label-button[data-label="${labelName}"]`);
        if (labelButton) {
            return labelButton.style.backgroundColor;
        }
        return '#ffff00'; // Default color if button not found
    }

    function exportAnnotations(silentMode = false) {
        console.log(`Exporting Annotations - Silent Mode: ${silentMode}`);
        console.log(`Total Annotations: ${annotations.length}`);
        console.log(`Total Relations: ${window.relations ? window.relations.length : 0}`);
        const startTime = performance.now();
        if (annotations.length === 0) {
            if (!silentMode) {
                alert("No annotations to export.");
            }
            return null;
        }

        // Include PDF filename in the export
        // Ensure globalYOffsetArr is calculated and valid
        if (!window.globalYOffsetArr || !Array.isArray(window.globalYOffsetArr) || window.globalYOffsetArr.length === 0) {
            window.globalYOffsetArr = [];
            const pages = document.querySelectorAll('.pageContainer[data-page-num]');
            let offsetSum = 0;
            for (let i = 0; i < pages.length; i++) {
                window.globalYOffsetArr[i] = offsetSum;
                offsetSum += pages[i].offsetHeight;
            }
            console.log('Calculated globalYOffsetArr:', window.globalYOffsetArr);
        }
        const exportData = {
            pdfFileName: currentFileName || 'unknown.pdf',
            annotations: annotations.map(anno => {
                if (!anno.globalRects || anno.globalRects.length === 0) {
                    // Calculate globalRects if not present
                    if (anno.rects && anno.rects.length > 0) {
                        const pageContainer = document.querySelector(`.pageContainer[data-page-num="${anno.page}"]`);
                        const pageHeight = pageContainer.offsetHeight;
                        const pageNum = parseInt(anno.page, 10);
                        const globalYOffset = window.globalYOffsetArr[pageNum] || 0;
                        anno.globalRects = anno.rects.map(r => ({
                            globalX: r.left,
                            globalY: globalYOffset + (pageHeight - r.top),

                        }));
                    } else {
                        anno.globalRects = [];
                    }
                }
                return anno;
            }),
            relations: (window.relations && Array.isArray(window.relations)) ? window.relations.map(rel => {
                // Add global coordinates for endpoints if possible
                const anno1 = (window.annotations || annotations || []).find(a => a.id === rel.fromId);
                const anno2 = (window.annotations || annotations || []).find(a => a.id === rel.toId);
                let fromGlobal = null, toGlobal = null;
                if (anno1) {
                    if (anno1.globalRects && anno1.globalRects.length > 0) {
                        fromGlobal = anno1.globalRects[0];
                    } else if (anno1.globalX !== undefined && anno1.globalY !== undefined) {
                        fromGlobal = { x: anno1.globalX, y: anno1.globalY };
                    }
                }
                if (anno2) {
                    if (anno2.globalRects && anno2.globalRects.length > 0) {
                        toGlobal = anno2.globalRects[0];
                    } else if (anno2.globalX !== undefined && anno2.globalY !== undefined) {
                        toGlobal = { x: anno2.globalX, y: anno2.globalY };
                    }
                }
                return { ...rel, fromGlobal, toGlobal };
            }) : []
        };


        if (silentMode) {
            console.log('Annotations prepared silently.');
            // Always create a JSON download, even in silent mode
            const dataStr = JSON.stringify(exportData, null, 2);
            const dataBlob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(dataBlob);

            const link = document.createElement('a');
            link.href = url;
            const exportFileName = (currentFileName ? currentFileName.replace(/\.pdf$/i, '') : 'annotations') + '.json';
            link.download = exportFileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);

            return exportData;
        }

        const dataStr = JSON.stringify(exportData, null, 2); // Pretty print JSON
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);

        const link = document.createElement('a');
        link.href = url;
        // Use the stored filename for export
        const exportFileName = (currentFileName ? currentFileName.replace(/\.pdf$/i, '') : 'annotations') + '.json';
        link.download = exportFileName;
        document.body.appendChild(link); // Required for Firefox
        link.click();
        document.body.removeChild(link); // Clean up
        URL.revokeObjectURL(url); // Free up memory

        const endTime = performance.now();
        console.log(`Annotations exported. Total time: ${(endTime - startTime).toFixed(2)}ms`);
        console.timeEnd('ExportAnnotationsPerformance');
        return exportData;
    }
});
