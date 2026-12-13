# Integration Notes for Your Existing App

1. Back up the existing project or create a Git commit.
2. Compare your existing folder structure with this starter kit.
3. Merge the files into the corresponding folders; do not overwrite your existing vehicle registry or viewer blindly.
4. Add `resolveJsonModule: true` to TypeScript config if your project requires it to import JSON.
5. Check that your Vite public path is compatible with `/models/...`.
6. Connect your existing vehicle selection handler to `getVehicleAsset()` and `loadVehicleModel()`.
7. Remove/dispose the previous model when switching vehicles.
8. Keep your current two illustrative models and their working behavior intact.
9. Add a visible "Asset not added" state for vehicles without a model.
10. Test the result in the actual browser.

## Important integration warning

`integrationExample.ts` demonstrates the loading lifecycle, but it is not a complete replacement for your app's existing state management. In a real React component, also handle loading state, errors, cancellation/stale selection, and component unmount cleanup.
