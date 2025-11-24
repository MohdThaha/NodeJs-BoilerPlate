//v1.7

require('dotenv').config();
const { BlobServiceClient, generateBlobSASQueryParameters, BlobSASPermissions, SASProtocol, StorageSharedKeyCredential } = require('@azure/storage-blob');
const { getSecretValue } = require("./azureKeyVaultService");
const fs = require('fs');
const path = require('path');
 
let containerClient;
let sharedKeyCredential;
let blobServiceClient;
let containerName;

let isInitialized = false;


const init = async () => {
  if (isInitialized) return; 

  try {
    let accountKey;

    if (process.env.ENVIRONMENT === "PROD" || process.env.ENVIRONMENT === "SBX") {
      accountKey = await getSecretValue("AZURE-STORAGE-ACCOUNT-KEY");
    } else {
      accountKey = process.env.AZURE_STORAGE_ACCOUNT_KEY;
    }     

    const account = process.env.AZURE_STORAGE_ACCOUNT_NAME;
    containerName = process.env.AZURE_BLOB_CONTAINER_NAME;

    if (!account || !accountKey || !containerName) {
      throw new Error("Missing required Azure storage config values.");
    }

    const connectionString = `DefaultEndpointsProtocol=https;AccountName=${account};AccountKey=${accountKey};EndpointSuffix=core.windows.net`;

    blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
    containerClient = blobServiceClient.getContainerClient(containerName);
    sharedKeyCredential = new StorageSharedKeyCredential(account, accountKey);

    isInitialized = true;

    console.log(`✅ Azure Blob Service initialized for container: ${containerName}`);
  } catch (error) {
    console.error("❌ Azure Blob init failed:", error.message);
    throw error;
  }
};



const ensureInitialized = async () => {
  if (!isInitialized) {
    await init();
  }
};



const addFileBlob = async (filePath, moduleFolder, organizationId) => {
  try {
    await ensureInitialized();

    const fileName = path.basename(filePath);
    const blobPath = `${process.env.ENVIRONMENT}/${process.env.PROJECT_NAME}/${organizationId}/${process.env.MODULE_NAME}/${moduleFolder}/${fileName}`;

    const blockBlobClient = containerClient.getBlockBlobClient(blobPath);
    await blockBlobClient.uploadFile(filePath);
    await deleteLocalFile(filePath);

    console.log(`📤 Blob uploaded: ${blobPath}`);
    return blockBlobClient.url; 
  } catch (err) {
    console.error('❌ Error uploading file:', err.message);
    throw new Error(`File upload failed: ${err.message}`);
  }
};





const generateSasToken = async (blobUrl) => {
  await ensureInitialized();

  try {
    const urlParts = new URL(blobUrl);
    const blobName = urlParts.pathname.replace(`/${containerName}/`, '');

    const startsOn = new Date(Date.now() - 60 * 60 * 1000); 
    const expiresOn = new Date(Date.now() + 72 * 60 * 60 * 1000);

    const sasToken = generateBlobSASQueryParameters({
      containerName,
      blobName,
      permissions: BlobSASPermissions.parse('r'),
      startsOn,
      expiresOn,
      protocol: SASProtocol.Https,
    }, sharedKeyCredential).toString();

    return `${blobUrl}?${sasToken}`;
  } catch (error) {
    console.error('❌ Error generating SAS URL:', error.message);
    throw error;
  }
};




const getFullUrlWithSas = async (blobName) => {
  await ensureInitialized();
  const blobUrl = containerClient.getBlockBlobClient(blobName).url;
  return generateSasToken(blobUrl);
};




const deleteBlob = async (blobInput) => {
  await ensureInitialized();

  let blobPath;
  try {
    // Check if it's a full URL
    if (blobInput.startsWith('http')) {
      const url = new URL(blobInput);
      blobPath = url.pathname.split('/').slice(2).join('/');
    } else {
      blobPath = blobInput;
    }

    const blockBlobClient = containerClient.getBlockBlobClient(blobPath);
    const result = await blockBlobClient.deleteIfExists();
    console.log(`🗑️ Blob deleted: ${blobPath}`);
    return result;
  } catch (err) {
    console.error('❌ Error deleting blob:', err.message);
    throw err;
  }
};




const deleteLocalFile = (filePath) => {
  return new Promise((resolve, reject) => {
    fs.unlink(filePath, (err) => {
      if (err) {
        console.error("❌ Error deleting local file:", err);
        reject(err);
      } else {
        console.log("🗑️ Local file deleted successfully");
        resolve();
      }
    });
  });
};


module.exports = {
  init, 
  addFileBlob,
  generateSasToken,
  getFullUrlWithSas,
  deleteLocalFile,
  deleteBlob,
};
