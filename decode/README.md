# JSON Decoder with Base64 Image Support

## Features
- Upload JSON files
- Decode and display text data
- Render base64 encoded images
- Drag and drop interface for rearranging data items

## Usage
1. Click on the file input to select a JSON file
2. JSON should be an array or object with optional `image` field containing base64 encoded image
3. Drag and drop data items to rearrange them
4. Click the 'x' button to remove a specific data item

## JSON Example
```json
[
  {
    "text": "Sample text 1",
    "image": "base64EncodedImageString..."
  },
  {
    "text": "Sample text 2",
    "image": "anotherBase64EncodedImageString..."
  }
]
```

## Requirements
- Modern web browser with JavaScript support
