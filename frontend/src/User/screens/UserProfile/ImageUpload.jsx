import React, { useRef, useState, useCallback, useEffect } from "react";
import { Camera, X } from "lucide-react";
import ReactCrop, { centerCrop, makeAspectCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { firstCharacters } from "../../../utilities/custom_modules/firstCharacter";
import toast from "react-hot-toast";

function centerAspectCrop(mediaWidth, mediaHeight, aspect) {
  return centerCrop(
    makeAspectCrop({ unit: "%", width: 90 }, aspect, mediaWidth, mediaHeight),
    mediaWidth,
    mediaHeight
  );
}

const ImageUpload = ({ currentImage, fallbackText, onImageSelect }) => {
  const fileInputRef = useRef(null);
  const imgRef = useRef(null);
  const canvasRef = useRef(null);

  const [preview, setPreview] = useState(currentImage || null);
  const [hovered, setHovered] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [crop, setCrop] = useState();
  const [completedCrop, setCompletedCrop] = useState();
  const [showCrop, setShowCrop] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    return () => {
      if (selectedImage) URL.revokeObjectURL(selectedImage);
    };
  }, [selectedImage]);

  useEffect(() => {
    setPreview(currentImage || null);
    setImageFailed(false);
  }, [currentImage]);

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";

    if (!file) return;

    const isHeic =
      file.type === "image/heic" ||
      file.type === "image/heif" ||
      /\.(heic|heif)$/i.test(file.name);
    if (!file.type.startsWith("image/") && !isHeic) {
      toast.error("Please select a valid image file.");
      return;
    }

    setConverting(true);
    try {
      let imageFile = file;
      if (isHeic) {
        const { default: convertHeic } = await import("heic2any");
        const converted = await convertHeic({
          blob: file,
          toType: "image/jpeg",
          quality: 0.9,
        });
        const jpegBlob = Array.isArray(converted) ? converted[0] : converted;
        imageFile = new File(
          [jpegBlob],
          file.name.replace(/\.(heic|heif)$/i, ".jpg"),
          { type: "image/jpeg" }
        );
      }

      setCompletedCrop(undefined);
      setCrop(undefined);
      setSelectedImage(URL.createObjectURL(imageFile));
      setShowCrop(true);
    } catch (error) {
      console.error("Could not prepare profile photo:", error);
      toast.error("Could not read this photo. Try a JPG or PNG image.");
    } finally {
      setConverting(false);
    }
  };

  const onImageLoad = (e) => {
    const { width, height } = e.currentTarget;
    const initialCrop = centerAspectCrop(width, height, 1);
    setCrop(initialCrop);
    setCompletedCrop({
      unit: "px",
      x: (initialCrop.x * width) / 100,
      y: (initialCrop.y * height) / 100,
      width: (initialCrop.width * width) / 100,
      height: (initialCrop.height * height) / 100,
    });
  };

  const finalizeCrop = useCallback(async () => {
    if (!imgRef.current || !canvasRef.current || !completedCrop) {
      toast.error("Select a crop area before finalizing the photo.");
      return;
    }

    try {
      const image = imgRef.current;
      const canvas = canvasRef.current;
      const pixelCrop = completedCrop;
      const scaleX = image.naturalWidth / image.width;
      const scaleY = image.naturalHeight / image.height;
      const ctx = canvas.getContext("2d");
      if (!ctx || !pixelCrop.width || !pixelCrop.height) {
        throw new Error("The selected crop area is empty.");
      }

      const pixelRatio = window.devicePixelRatio || 1;
      canvas.width = Math.round(pixelCrop.width * pixelRatio);
      canvas.height = Math.round(pixelCrop.height * pixelRatio);
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        image,
        pixelCrop.x * scaleX,
        pixelCrop.y * scaleY,
        pixelCrop.width * scaleX,
        pixelCrop.height * scaleY,
        0,
        0,
        pixelCrop.width,
        pixelCrop.height
      );

      const base64Image = canvas.toDataURL("image/jpeg");
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92)
      );
      if (!blob) {
        throw new Error("Could not create the cropped photo.");
      }

      const croppedFile = new File([blob], "profile-photo.jpg", {
        type: "image/jpeg",
      });
      onImageSelect?.(croppedFile, base64Image);
      setPreview(base64Image);
      setImageFailed(false);
      setShowCrop(false);
      setSelectedImage(null);
    } catch (error) {
      console.error("Could not crop profile photo:", error);
      toast.error(error.message || "Could not crop the selected photo.");
    }
  }, [completedCrop, onImageSelect]);

  const handleRemove = () => {
    setPreview(null);
    setImageFailed(false);
    if (onImageSelect) onImageSelect(null, null);
  };

  return (
    <>
      <div
        className="relative w-32 h-32 group"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {preview && !imageFailed ? (
          <img
            src={preview}
            alt="Profile"
            onError={() => setImageFailed(true)}
            className="w-full h-full rounded-full object-cover border border-gray-300"
          />
        ) : (
          <div
            aria-label={fallbackText ? `${fallbackText} initials` : "Profile initials"}
            className="w-full h-full rounded-full border border-gray-300 bg-blue-200 flex items-center justify-center text-3xl font-semibold text-white"
          >
            {firstCharacters(fallbackText)}
          </div>
        )}

        <input
          type="file"
          accept="image/*,.heic,.heif"
          ref={fileInputRef}
          className="hidden"
          onChange={handleFileSelect}
        />

        {hovered && !converting && (
          <div className="absolute inset-0 bg-black/70 rounded-full flex items-center justify-center gap-4 transition-all">
            <button
              type="button"
              onClick={() => {
                fileInputRef.current.click();
              }}
              className="flex items-center gap-1 text-white text-2xl rounded-full shadow cursor-pointer hover:bg-white/80 hover:p-2 transition-all"
            >
              <Camera size={30} />
            </button>
            <button
              type="button"
              onClick={handleRemove}
              className="flex items-center text-red-600 rounded-full shadow cursor-pointer hover:bg-white/80 hover:p-2 transition-all"
            >
              <X size={30} />
            </button>
          </div>
        )}
      </div>
      {converting && (
        <p role="status" className="mt-2 text-center text-sm text-gray-600">
          Preparing photo…
        </p>
      )}

      {/* Crop Modal */}
      {showCrop && (
        <div className="fixed inset-0 bg-black/70 flex flex-col items-center justify-center z-50 p-4">
          <div className="bg-white p-auto rounded-xl shadow-lg flex flex-col items-center overflow-auto max-h-[90vh] max-w-[65vw]">
            <h3 className="mb-3 font-semibold text-gray-700">
              Crop your image
            </h3>

            {selectedImage && (
              <ReactCrop
                crop={crop}
                onChange={(_, percentCrop) => setCrop(percentCrop)}
                onComplete={(c) => setCompletedCrop(c)}
                aspect={1}
              >
                <img
                  ref={imgRef}
                  alt="Crop target"
                  src={selectedImage}
                  onLoad={onImageLoad}
                  className="max-w-[90vw] max-h-[70vh] object-contain"
                />
              </ReactCrop>
            )}

            <div className="flex gap-4 mt-4 fixed bottom-10 z-index-5000">
              <button
                type="button"
                onClick={() => {
                  setShowCrop(false);
                  setSelectedImage(null);
                  setCompletedCrop(undefined);
                }}
                className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300 rounded-2xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={finalizeCrop}
                className="px-4 py-2 bg-blue-600 text-white rounded-2xl hover:bg-blue-700  cursor-pointer"
              >
                Finalize Crop
              </button>
            </div>
          </div>
          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}
    </>
  );
};

export default ImageUpload;
