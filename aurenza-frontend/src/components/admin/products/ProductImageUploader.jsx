import { useState } from 'react';
import toast from 'react-hot-toast';
import { uploadImages } from '../../../api/product';

export default function ProductImageUploader({
  images = [],
  onImagesChange,
  tryOnImage = '',
  onTryOnImageChange,
  maxImages = 8,
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadingTryOn, setUploadingTryOn] = useState(false);

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (images.length + files.length > maxImages) {
      toast.error(`Maximum ${maxImages} images allowed per product`);
      return;
    }

    const formData = new FormData();
    files.forEach((file) => formData.append('images', file));

    setUploading(true);
    try {
      const res = await uploadImages(formData);
      const newUrls = res.urls || [];
      onImagesChange([...images, ...newUrls]);
      toast.success('Images uploaded successfully');
    } catch (err) {
      console.error('Image upload failed:', err);
      toast.error(err.response?.data?.message || 'Failed to upload images');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleTryOnFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('images', file);

    setUploadingTryOn(true);
    try {
      const res = await uploadImages(formData);
      const url = res.urls?.[0];
      if (url) {
        onTryOnImageChange(url);
        toast.success('Try-on image uploaded successfully');
      }
    } catch (err) {
      console.error('Try-on upload failed:', err);
      toast.error(err.response?.data?.message || 'Failed to upload try-on image');
    } finally {
      setUploadingTryOn(false);
      e.target.value = '';
    }
  };

  const removeImage = (indexToRemove) => {
    onImagesChange(images.filter((_, idx) => idx !== indexToRemove));
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-xs font-medium ink-soft mb-1.5">
          Product Images ({images.length}/{maxImages})
        </label>
        <p className="text-xs ink-muted mb-3">
          Upload high quality product photos. The first image will be used as primary thumbnail.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
          {images.map((url, idx) => (
            <div key={url + idx} className="admin-thumb-tile">
              <img src={url} alt={`Product ${idx + 1}`} className="w-full h-full object-cover" />
              {idx === 0 && (
                <span className="catalogue-badge-brass absolute top-2 left-2">
                  Main
                </span>
              )}
              <button
                type="button"
                onClick={() => removeImage(idx)}
                className="admin-thumb-remove"
                title="Remove image"
                aria-label={`Remove image ${idx + 1}`}
              >
                Remove
              </button>
            </div>
          ))}

          {images.length < maxImages && (
            <label className="admin-upload-dropzone">
              {uploading ? (
                <div className="flex flex-col items-center gap-2">
                  <span className="admin-spinner" aria-hidden="true" />
                  <span className="text-xs ink-muted">Uploading…</span>
                </div>
              ) : (
                <>
                  <span className="text-xs font-medium">
                    + Upload Images
                  </span>
                  <span className="text-[11px] ink-muted mt-1">PNG, JPG, WEBP up to 5MB</span>
                </>
              )}
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileChange}
                disabled={uploading}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>

      <div className="pt-4 border-t hairline-rule">
        <label className="block text-xs font-medium ink-soft mb-1">
          Virtual Try-On Asset (Optional Transparent PNG)
        </label>
        <p className="text-xs ink-muted mb-3">
          Upload an isolated transparent PNG for virtual try-on overlay (necklaces, earrings, rings).
        </p>

        <div className="flex items-center gap-4">
          {tryOnImage ? (
            <div className="admin-thumb-tile w-20 h-20 p-2">
              <img src={tryOnImage} alt="Try-on Preview" className="max-w-full max-h-full object-contain" />
              <button
                type="button"
                onClick={() => onTryOnImageChange('')}
                className="admin-thumb-remove"
                title="Remove try-on image"
                aria-label="Remove try-on image"
              >
                ×
              </button>
            </div>
          ) : null}

          <label className="btn-secondary cursor-pointer">
            {uploadingTryOn && <span className="admin-spinner admin-spinner--sm" aria-hidden="true" />}
            <span>{tryOnImage ? 'Replace Try-On PNG' : 'Upload Try-On PNG'}</span>
            <input
              type="file"
              accept="image/png"
              onChange={handleTryOnFileChange}
              disabled={uploadingTryOn}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
