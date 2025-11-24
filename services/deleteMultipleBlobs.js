// v1.0
const { deleteBlob } = require("./azureBlobService copy"); // ✅ Import the existing single-delete function


exports.deleteMultipleBlobs = async (blobUrls = []) => {
  if (!Array.isArray(blobUrls) || blobUrls.length === 0) {
    console.warn("⚠️ No blob URLs provided for deletion.");
    return { deleted: [], failed: [] };
  }

  const results = { deleted: [], failed: [] };

  await Promise.all(
    blobUrls.map(async (blobInput) => {
      try {
        // Just call deleteBlob — no need to store `result`
        await deleteBlob(blobInput);
        results.deleted.push(blobInput);
        console.log(`🗑️ Deleted successfully: ${blobInput}`);
      } catch (error) {
        console.error(`❌ Failed to delete: ${blobInput}`, error.message);
        results.failed.push(blobInput);
      }
    })
  );

  return results;
};