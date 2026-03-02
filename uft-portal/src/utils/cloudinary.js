
const CLOUD_NAME = 'YOUR_CLOUDINARY_CLOUD_NAME'; // Replace with your Cloudinary cloud name
const UPLOAD_PRESET = 'uft_uploads'; // Create this unsigned preset in Cloudinary dashboard

export async function uploadToCloudinary(file, folder) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);
  formData.append('folder', `uft/${folder}`);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) throw new Error('Cloudinary upload failed');
  const data = await res.json();
  return data.secure_url;
}

export async function uploadPaymentProof(file, memberId) {
  return uploadToCloudinary(file, `payments/${memberId}/proofs`);
}

export async function uploadMemberID(file, memberId) {
  return uploadToCloudinary(file, `members/${memberId}/id`);
}

export async function uploadMemberPhoto(file, memberId) {
  return uploadToCloudinary(file, `members/${memberId}/photo`);
}

export async function uploadPDFToCloudinary(pdfBlob, folder, filename) {
  const file = new File([pdfBlob], filename, { type: 'application/pdf' });
  return uploadToCloudinary(file, folder);
}
