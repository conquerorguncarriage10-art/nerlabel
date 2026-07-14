# NER Labeling Tool

## Modular Utilities

This project includes optional modular utilities in the `modules/` directory:

### Available Modules

- `coordinate-utils.js`: Coordinate calculation helpers
- `export-utils.js`: Annotation export functions
- `relation-utils.js`: Cross-page relation rendering

### Usage

These modules are optional and can be imported if needed:

```javascript
import { calculateGlobalCoordinates } from './modules/coordinate-utils.js';
import { exportAnnotations } from './modules/export-utils.js';
import { renderCrossPageRelationArrows } from './modules/relation-utils.js';
```

### Important Notes

- These modules do not replace the main `script.js`
- They provide additional utility functions
- Designed to be imported selectively without breaking existing functionality