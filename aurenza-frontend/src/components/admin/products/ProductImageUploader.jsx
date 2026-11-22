import { useState } from 'react';
import { FiUploadCloud, FiX, FiImage, FiCheck } from 'react-icons/fi';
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
    const updated = images.filter((_, idx) => idx !== indexToRemove);
    onImagesChange(updated);
  };

  return (
    <div className="space-y-6">
      {/* Product Main Images */}
      <div>
        <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
          Product Images ({images.length}/{maxImages})
        </label>
        <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
          Upload high quality product photos. The first image will be used as primary thumbnail.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
          {images.map((url, idx) => (
            <div
              key={url + idx}
              className="relative group aspect-square rounded-lg overflow-hidden border border-gray-700 bg-gray-900 flex items-center justify-center"
            >
              <img src={url} alt={`Product ${idx + 1}`} className="w-full h-full object-cover" />
              {idx === 0 && (
                <span className="absolute top-2 left-2 bg-yellow-500 text-black text-[10px] font-bold px-2 py-0.5 rounded shadow">
                  Main
                </span>
              )}
              <button
                type="button"
                onClick={() => removeImage(idx)}
                className="absolute top-2 right-2 bg-red-600 text-white p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                title="Remove image"
              >
                <FiX size={14} />
              </button>
            </div>
          ))}

          {images.length < maxImages && (
            <label className="border-2 border-dashed border-gray-700 hover:border-yellow-500 rounded-lg aspect-square flex flex-col items-center justify-center cursor-pointer transition-colors p-4 text-center">
              {uploading ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-6 h-6 border-2 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-xs text-gray-400">Uploading...</span>
                </div>
              ) : (
                <>
                  <FiUploadCloud size={24} className="text-gray-400 mb-2" />
                  <span className="text-xs font-medium text-gray-300">Upload Images</span>
                  <span className="text-[10px] text-gray-500 mt-1">PNG, JPG, WEBP up to 5MB</span>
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

      {/* Virtual Try-On PNG Overlay */}
      <div className="pt-4 border-t border-gray-800">
        <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
          Virtual Try-On Asset (Optional Transparent PNG)
        </label>
        <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
          Upload an isolated transparent PNG for virtual try-on overlay (necklaces, earrings, rings).
        </p>

        <div className="flex items-center gap-4">
          {tryOnImage ? (
            <div className="relative group w-20 h-20 rounded-lg overflow-hidden border border-yellow-500/40 bg-gray-900 flex items-center justify-center p-2">
              <img src={tryOnImage} alt="Try-on Preview" className="max-w-full max-h-full object-contain" />
              <button
                type="button"
                onClick={() => onTryOnImageChange('')}
                className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                title="Remove try-on image"
              >
                <FiX size={12} />
              </button>
            </div>
          ) : null}

          <label className="btn-outline text-xs px-4 py-2.5 flex items-center gap-2 cursor-pointer">
            {uploadingTryOn ? (
              <div className="w-4 h-4 border-2 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <FiImage size={16} />
            )}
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
