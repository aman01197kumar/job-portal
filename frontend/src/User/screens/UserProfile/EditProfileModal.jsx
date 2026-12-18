import React, { useCallback, useEffect, useState } from "react";
import {
  X,
  Save,
  User,
  Mail,
  MapPin,
  Globe,
  Github,
  Linkedin,
  Briefcase,
  Building,
  Calendar,
  Locate,
} from "lucide-react";
import { TechStackDropdown } from "./TechStackDropdown";
import ImageUpload from "./ImageUpload";
import axios from "axios";
import toast from "react-hot-toast";
import { END_POINTS } from "../../../assets/END_POINTS";
import Loader from "../../../utilities/components/Loader";

export const EditProfileModal = ({
  user,
  isOpen,
  onClose,
  onSaved,
  token,
  userId,
}) => {
  const [formData, setFormData] = useState(user || {});
  const [savingChanges, setSavingChanges] = useState(false);
  const [locating, setLocating] = useState(false);
  const BASE_URL = import.meta.env.VITE_BASE_URL;
  const GEO_LOCATION_API_KEY = import.meta.env.VITE_GEO_LOCATION_API_KEY;

  useEffect(() => {
    if (isOpen) setFormData(user || {});
  }, [isOpen, user]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleTechStackChange = useCallback((techStack) => {
    setFormData((prev) => ({
      ...prev,
      techStack,
    }));
  }, []);

  if (!isOpen) return null;

  const handleImageSelect = (file, base64Image) => {
    setFormData((prev) => ({
      ...prev,
      image: file, // actual File object for upload
      imagePreview: base64Image, // optional, for showing preview
      profile_img: file ? prev.profile_img : "",
      removeProfileImage: !file,
    }));
  };

  const handleUseCurrentLocation = async () => {
    if (!navigator.geolocation) {
      toast.error("Your browser does not support location services.");
      return;
    }

    setLocating(true);
    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000,
        });
      });
      const { latitude, longitude } = position.coords;
      const coordinates = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
      let location = coordinates;

      if (GEO_LOCATION_API_KEY) {
        try {
          const response = await axios.get(
            "https://maps.googleapis.com/maps/api/geocode/json",
            {
              params: {
                latlng: `${latitude},${longitude}`,
                key: GEO_LOCATION_API_KEY,
              },
            }
          );
          const result = response?.data?.results?.[0];
          const addressComponents = result?.address_components || [];
          const cityTypes = [
            "locality",
            "postal_town",
            "sublocality_level_1",
            "administrative_area_level_3",
            "administrative_area_level_2",
          ];
          const city = cityTypes
            .map((type) =>
              addressComponents.find((component) =>
                component.types?.includes(type)
              )
            )
            .find(Boolean)?.long_name;
          location = city || result?.formatted_address || coordinates;
        } catch (error) {
          console.error("Unable to reverse geocode current location:", error);
        }
      }

      handleInputChange("location", location);
      toast.success("Current location added.");
    } catch (error) {
      console.error("Unable to get current location:", error);
      toast.error(
        error.code === 1
          ? "Location is blocked. Allow it in this site's browser settings, then try again."
          : error.code === 3
            ? "Location request timed out. Please try again."
            : "Unable to get your current location."
      );
    } finally {
      setLocating(false);
    }
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    const formDataToSend = new FormData();

    // append text fields
    formDataToSend.append("bio", formData.bio || "");
    formDataToSend.append("location", formData.location || "");
    formDataToSend.append("website", formData.website || "");
    formDataToSend.append("github", formData.github || "");
    formDataToSend.append("linkedIn", formData.linkedIn || "");
    formDataToSend.append("jobTitle", formData.jobTitle || "");
    formDataToSend.append("company", formData.company || "");
    formDataToSend.append(
      "yearsOfExperience",
      formData.yearsOfExperience || ""
    );
    formDataToSend.append(
      "availabilityStatus",
      formData.availabilityStatus || ""
    );
    formDataToSend.append(
      "techStack",
      JSON.stringify(Array.isArray(formData.techStack) ? formData.techStack : [])
    );
    formDataToSend.append(
      "removeProfileImage",
      formData.removeProfileImage ? "true" : "false"
    );

    // append files (make sure you're setting them in state correctly)
    if (formData.image instanceof File) {
      formDataToSend.append("image", formData.image);
    }
    if (formData.resume instanceof File) {
      formDataToSend.append("resume", formData.resume);
    }

    try {
      if (!userId && !user?.userId) {
        throw new Error("Your user account could not be identified. Please reload and try again.");
      }
      const authToken = token || localStorage.getItem("token");
      if (!authToken) {
        throw new Error("Your session has expired. Please sign in again.");
      }
      setSavingChanges(true);

      const response = await axios.put(
        `${BASE_URL}/${END_POINTS.UPDATE_USER_PROFILE}/${userId || user.userId}`,
        formDataToSend,
        { headers: { Authorization: `Bearer ${authToken}` } }
      );

      if (!response.data?.success) {
        throw new Error(response.data?.message || "Could not update your profile.");
      }
      const updatedProfile = response.data.data;
      setFormData(updatedProfile);
      onSaved?.(updatedProfile);
      toast.success(response.data.message || "Profile updated successfully.");
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to update profile."
      );
    } finally {
      // Always reset the loader, even if there's an error
      setSavingChanges(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
          <h3 className="text-2xl font-bold text-gray-900">Edit Profile</h3>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-white hover:bg-opacity-50 rounded-full transition-all duration-200"
          >
            <X size={24} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto max-h-[calc(90vh-140px)]">
          <form
            id="edit-profile-form"
            onSubmit={handleSubmit}
            className="p-6 space-y-8"
          >
            {/* Profile Image */}
            <div className="flex justify-center pb-6 border-b border-gray-100">
              <ImageUpload
                currentImage={
                  formData.imagePreview ||
                  (formData.profile_img
                    ? /^https?:\/\//i.test(formData.profile_img)
                      ? formData.profile_img
                      : `${BASE_URL}/${formData.profile_img}`
                    : "")
                }
                fallbackText={formData.username || formData.fullName}
                onImageSelect={handleImageSelect}
              />
            </div>

            {/* Basic Information */}
            <div className="space-y-6">
              <h4 className="text-lg font-semibold text-gray-900 flex items-center">
                <User size={20} className="mr-2 text-blue-500" />
                Basic Information
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Username
                  </label>
                  <input
                    type="text"
                    value={user?.username? user?.username : user?.fullName}
                    disabled
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Mail size={16} className="inline mr-2" />
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email || ""}
                    disabled
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                  />
                </div>

                <div className="w-full">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <MapPin size={16} className="inline mr-2" />
                    Location
                  </label>

                  <input
                    type="text"
                    value={formData.location || ""}
                    onChange={(e) =>
                      handleInputChange("location", e.target.value)
                    }
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    placeholder="Enter location"
                  />

                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleUseCurrentLocation}
                    className="flex items-center mt-2 text-sm text-blue-500 hover:underline disabled:cursor-wait disabled:opacity-60"
                  >
                    <Locate className="w-4 h-4 mr-1" />
                    {locating ? "Getting current location…" : "Use current location"}
                  </button>
                  <p className="mt-1 text-xs text-gray-500">
                    Browser location permission is required.
                  </p>
                </div>
              </div>
            </div>

            {/* Professional Information */}
            <div className="space-y-6">
              <h4 className="text-lg font-semibold text-gray-900 flex items-center">
                <Briefcase size={20} className="mr-2 text-blue-500" />
                Professional Information
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Job Title
                  </label>
                  <input
                    type="text"
                    value={formData.jobTitle || ""}
                    onChange={(e) =>
                      handleInputChange("jobTitle", e.target.value)
                    }
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    placeholder="Enter job title"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Building size={16} className="inline mr-2" />
                    Company
                  </label>
                  <input
                    type="text"
                    value={formData.company || ""}
                    onChange={(e) =>
                      handleInputChange("company", e.target.value)
                    }
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    placeholder="Enter company name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Calendar size={16} className="inline mr-2" />
                    Years of Experience
                  </label>
                  <input
                    type="number"
                    value={formData.yearsOfExperience || 0}
                    onChange={(e) =>
                      handleInputChange(
                        "yearsOfExperience",
                        parseInt(e.target.value) || 0
                      )
                    }
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    min="0"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Availability Status
                  </label>
                  <select
                    value={formData.availabilityStatus || ""}
                    onChange={(e) =>
                      handleInputChange(
                        "availabilityStatus",
                        e.target.value
                      )
                    }
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                  >
                    <option value="">Availability Status</option>
                    <option value="available">Available</option>
                    <option value="busy">Busy</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                </div>
              </div>
            </div>

            {/* About */}
            <div className="space-y-4">
              <h4 className="text-lg font-semibold text-gray-900">About</h4>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Bio
                </label>
                <textarea
                  value={formData.bio || ""}
                  onChange={(e) => handleInputChange("bio", e.target.value)}
                  rows={4}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200 resize-none"
                  placeholder="Tell us about yourself..."
                />
              </div>
            </div>

            {/* Social Links */}
            <div className="space-y-6">
              <h4 className="text-lg font-semibold text-gray-900 flex items-center">
                <Globe size={20} className="mr-2 text-blue-500" />
                Social Links
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Website
                  </label>
                  <input
                    type="url"
                    value={formData.website || ""}
                    onChange={(e) =>
                      handleInputChange("website", e.target.value)
                    }
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    placeholder="https://yourwebsite.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Github size={16} className="inline mr-2" />
                    GitHub
                  </label>
                  <input
                    type="text"
                    value={formData.github || ""}
                    onChange={(e) =>
                      handleInputChange("github", e.target.value)
                    }
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    placeholder="username"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Linkedin size={16} className="inline mr-2" />
                    LinkedIn
                  </label>
                  <input
                    type="text"
                    value={formData.linkedIn || ""}
                    onChange={(e) =>
                      handleInputChange("linkedIn", e.target.value)
                    }
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    placeholder="username"
                  />
                </div>
              </div>
            </div>

            {/* Tech Stacks */}
            <div className="space-y-4">
              <h4 className="text-lg font-semibold text-gray-900">
                Tech Stacks
              </h4>
              <TechStackDropdown
                onSelectionChange={handleTechStackChange}
                profileTechStacks={
                  Array.isArray(user?.techStack) ? user.techStack : []
                }
              />
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="flex justify-end space-x-4 p-6 border-t border-gray-200 bg-gray-50">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-3 text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg transition-all duration-200 font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="edit-profile-form"
            disabled={savingChanges}
            className="px-6 py-3 bg-blue-500 text-white hover:bg-blue-600 rounded-lg transition-all duration-200 flex items-center font-medium shadow-lg hover:shadow-xl"
          >
            {savingChanges ? (
              <>
                <Loader width={5} height={5} />
                Saving Changes
              </>
            ) : (
              <>
                <Save size={16} className="mr-2" />
                Save Changes
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
