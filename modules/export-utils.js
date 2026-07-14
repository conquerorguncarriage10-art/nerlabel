// Export Utility Functions
// These functions can be imported if needed, but won't interfere with existing script

export function exportAnnotations(silentMode = false) {
    const annotations = window.annotations || [];
    
    if (annotations.length === 0) {
        if (!silentMode) {
            alert('No annotations to export.');
        }
        return null;
    }

    // Ensure globalYOffsetArr is calculated
    if (!window.globalYOffsetArr || !Array.isArray(window.globalYOffsetArr) || window.globalYOffsetArr.length === 0) {
        window.globalYOffsetArr = [];
        const pages = document.querySelectorAll('.pageContainer[data-page-num]');
        let offsetSum = 0;
        for (let i = 0; i < pages.length; i++) {
            window.globalYOffsetArr[i] = offsetSum;
            offsetSum += pages[i].offsetHeight;
        }
    }

    const exportData = {
        pdfFileName: window.currentFileName || 'unknown.pdf',
        annotations: annotations.map(anno => {
            if (!anno.globalRects || anno.globalRects.length === 0) {
                if (anno.rects && anno.rects.length > 0) {
                    const pageContainer = document.querySelector(`.pageContainer[data-page-num="${anno.page}"]`);
                    const pageHeight = pageContainer.offsetHeight;
                    const pageNum = parseInt(anno.page, 10);
                    const globalYOffset = window.globalYOffsetArr[pageNum] || 0;
                    anno.globalRects = anno.rects.map(r => ({
                        globalX: r.left,
                        globalY: globalYOffset + (pageHeight - r.top),
                        width: r.width,
                        height: r.height
                    }));
                } else {
                    anno.globalRects = [];
                }
            }
            return anno;
        }),
        relations: (window.relations && Array.isArray(window.relations)) ? window.relations.map(rel => {
            const anno1 = annotations.find(a => a.id === rel.fromId);
            const anno2 = annotations.find(a => a.id === rel.toId);
            let fromGlobal = null, toGlobal = null;

            if (anno1 && anno1.globalRects && anno1.globalRects.length > 0) {
                fromGlobal = anno1.globalRects[0];
            }
            if (anno2 && anno2.globalRects && anno2.globalRects.length > 0) {
                toGlobal = anno2.globalRects[0];
            }

            return { ...rel, fromGlobal, toGlobal };
        }) : []
    };

    if (silentMode) {
        return exportData;
    }

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);

    const link = document.createElement('a');
    link.href = url;
    const exportFileName = (window.currentFileName ? window.currentFileName.replace(/\.pdf$/i, '') : 'annotations') + '.json';
    link.download = exportFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return exportData;
}

export function getLabelColor(labelName) {
    const labelButton = document.querySelector(`.label-button[data-label="${labelName}"]`);
    return labelButton ? labelButton.style.backgroundColor : '#ffff00';
}