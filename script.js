document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('file-input');
    const loadPdfButton = document.getElementById('load-pdf-button');
    const pdfViewer = document.getElementById('pdf-viewer');
    console.log('pdfViewer element:', pdfViewer); // Log the pdfViewer element
    const viewerContainer = document.getElementById('viewerContainer'); // Get the container
    console.log('viewerContainer element:', viewerContainer); // Log the viewerContainer element
    const labelList = document.getElementById('label-list');
    const annotationList = document.getElementById('annotation-list');
    const exportButton = document.getElementById('export-button');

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

    // --- Core Functions ---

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

                // Render all pages
                for (let pageNum = 1; pageNum <= currentPdfDoc.numPages; pageNum++) {
                    await renderPage(pageNum);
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

    async function renderPage(pageNum) {
        if (!currentPdfDoc) return;

        try {
            const page = await currentPdfDoc.getPage(pageNum);
            const scale = 1.5; // Adjust scale as needed
            const viewport = page.getViewport({ scale: scale });

            // Prepare canvas element
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            canvas.dataset.pageNum = pageNum; // Store page number

            // Prepare div for text layer
            const textLayerDiv = document.createElement('div');
            textLayerDiv.className = 'textLayer';
            textLayerDiv.style.width = `${viewport.width}px`;
            textLayerDiv.style.height = `${viewport.height}px`;
            textLayerDiv.dataset.pageNum = pageNum;

            // Create a container for canvas and text layer to manage positioning
            const pageContainer = document.createElement('div');
            pageContainer.classList.add('pageContainer'); // Add a class for easier selection
            pageContainer.dataset.pageNum = pageNum; // Add page number data attribute
            pageContainer.style.position = 'relative'; // Needed for absolute positioning of textLayer
            pageContainer.style.width = `${viewport.width}px`;
            pageContainer.style.height = `${viewport.height}px`;
            pageContainer.style.margin = '10px auto'; // Center page container

            // Prepare div for annotation layer
            const annotationLayerDiv = document.createElement('div');
            annotationLayerDiv.className = 'annotationLayer';
            annotationLayerDiv.style.width = `${viewport.width}px`;
            annotationLayerDiv.style.height = `${viewport.height}px`;
            annotationLayerDiv.dataset.pageNum = pageNum;

            pageContainer.appendChild(canvas);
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
        newAnnotation.rects = highlightRects; // Store the calculated rectangles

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
            // Include page number if available
            const pageText = anno.page ? ` (Page ${anno.page})` : '';
            li.textContent = `[${anno.label}] ${anno.text}${pageText}`;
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

            // Update the annotation list displayed in the sidebar
            updateAnnotationList();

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


    function exportAnnotations() {
        if (annotations.length === 0) {
            alert("No annotations to export.");
            return;
        }

        // Include PDF filename in the export
        const exportData = {
            pdfFileName: currentFileName || 'unknown.pdf',
            annotations: annotations // Already includes text, label, color, page (if available)
        };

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

        console.log('Annotations exported.');
    }

    // --- Helper Functions ---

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
                        highlight.style.backgroundColor = newColor || 'rgba(255, 255, 0, 0.3)'; // Update highlight color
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


});
