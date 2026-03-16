// src/pages/admin/AdminPropertyForm.jsx
import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { FiChevronDown, FiChevronUp, FiArrowLeft } from "react-icons/fi";
import toast from "react-hot-toast";
import adminService from "../../services/adminService";
import "../../styles/admin/AdminProperties.css";
import "../../styles/admin/cp/AdminCPCreate.css";

const AdminPropertyForm = () => {
  const { propertyId } = useParams();
  const navigate = useNavigate();
  const isEditMode = !!propertyId;

  const [loading, setLoading] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [property, setProperty] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [propertyTypes, setPropertyTypes] = useState([]);

  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    image: false,
    pricing: false,
    returns: false,
    dates: false,
    seo: false,
  });

  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const [formData, setFormData] = useState({
    // Basic Info
    name: "",
    slug: "",
    description: "",
    builder_name: "",

    // Location
    address: "",
    city: "",
    state: "",
    country: "India",
    locality: "",
    pincode: "",
    latitude: "",
    longitude: "",

    // Property Type
    property_type: "",

    // Specifications
    total_area: "",
    total_units: "",
    available_units: "",

    // Pricing
    price_per_unit: "",
    minimum_investment: "",
    maximum_investment: "",
    target_amount: "",
    funded_amount: "",

    // Returns
    expected_return_percentage: "",
    gross_yield: "",
    potential_gain: "",
    expected_return_period: "",

    // Tenure
    lock_in_period: "",
    project_duration: "",

    // Dates
    launch_date: "",
    funding_start_date: "",
    funding_end_date: "",
    possession_date: "",

    // Status
    status: "draft",

    // Visibility flags
    is_featured: false,
    is_published: false,
    is_public_sale: true,
    is_presale: false,

    // Features
    amenities: [],
    highlights: [],

    // SEO
    meta_title: "",
    meta_description: "",
  });

  const dateOnly = (value) =>
    value ? String(value).slice(0, 10) : "";

  useEffect(() => {
    const init = async () => {
      await fetchPropertyTypes();
      if (isEditMode) {
        await fetchPropertyDetail();
      } else {
        setLoading(false);
      }
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId]);

  const fetchPropertyTypes = async () => {
    try {
      const res = await adminService.getPropertyTypes();
      // expect: { success: true, data: [{ value, label }, ...] }
      if (res.success && Array.isArray(res.data)) {
        setPropertyTypes(res.data);
      }
    } catch (error) {
      console.error("❌ Error fetching property types:", error);
      toast.error("Failed to load property types");
    }
  };

  const fetchPropertyDetail = async () => {
    setLoading(true);
    try {
      const response = await adminService.getPropertyDetail(propertyId);

      if (response.success) {
        const p = response.data;
        setProperty(p);

        setFormData((prev) => ({
          ...prev,
          name: p.name || "",
          slug: p.slug || "",
          description: p.description || "",
          builder_name: p.builder_name || "",

          address: p.address || "",
          city: p.city || "",
          state: p.state || "",
          country: p.country || "India",
          locality: p.locality || "",
          pincode: p.pincode || "",
          latitude: p.latitude || "",
          longitude: p.longitude || "",

          property_type: p.property_type || "",

          total_area: p.total_area || "",
          total_units: p.total_units || "",
          available_units: p.available_units || "",

          price_per_unit: p.price_per_unit || "",
          minimum_investment: p.minimum_investment || "",
          maximum_investment: p.maximum_investment || "",
          target_amount: p.target_amount || "",
          funded_amount: p.funded_amount || "",

          expected_return_percentage: p.expected_return_percentage || "",
          gross_yield: p.gross_yield || "",
          potential_gain: p.potential_gain || "",
          expected_return_period: p.expected_return_period || "",

          lock_in_period: p.lock_in_period || "",
          project_duration: p.project_duration || "",

          launch_date: dateOnly(p.launch_date),
          funding_start_date: dateOnly(p.funding_start_date),
          funding_end_date: dateOnly(p.funding_end_date),
          possession_date: dateOnly(p.possession_date),

          status: p.status || "draft",
          is_featured: !!p.is_featured,
          is_published: !!p.is_published,
          is_public_sale: p.is_public_sale ?? true,
          is_presale: !!p.is_presale,

          amenities: p.amenities || [],
          highlights: p.highlights || [],

          meta_title: p.meta_title || "",
          meta_description: p.meta_description || "",
        }));

        if (p.featured_image_url) {
          setImagePreview(p.featured_image_url);
        }
      }
    } catch (error) {
      console.error("❌ Error fetching property:", error);
      toast.error("Failed to load property details");
      navigate("/panel/properties");
    } finally {
      setLoading(false);
    }
  };

  const REQUIRED_FIELDS = {
    name: 'Property name is required',
    builder_name: 'Builder / developer name is required',
    city: 'City is required',
    property_type: 'Property type is required',
    minimum_investment: 'Minimum investment amount is required',
    target_amount: 'Target funding amount is required',
    project_duration: 'Project duration is required',
  };

  const FIELD_SECTION = {
    name: 'basic', builder_name: 'basic', city: 'basic', property_type: 'basic',
    minimum_investment: 'pricing', target_amount: 'pricing',
    project_duration: 'returns',
  };

  const validateField = (name, value) => {
    if (REQUIRED_FIELDS[name] && !String(value).trim()) return REQUIRED_FIELDS[name];
    if (name === 'pincode' && value && !/^\d{6}$/.test(value)) return 'Pincode must be 6 digits';
    if (name === 'minimum_investment' && value && Number(value) <= 0) return 'Must be greater than 0';
    if (name === 'target_amount' && value && Number(value) <= 0) return 'Must be greater than 0';
    if (name === 'project_duration' && value && Number(value) <= 0) return 'Must be greater than 0';
    if (name === 'maximum_investment' && value && formData.minimum_investment && Number(value) < Number(formData.minimum_investment)) {
      return 'Maximum investment must be ≥ minimum investment';
    }
    return '';
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    const newValue = type === 'checkbox' ? checked : value;
    setFormData((prev) => ({ ...prev, [name]: newValue }));
    if (touched[name]) {
      setErrors(prev => ({ ...prev, [name]: validateField(name, newValue) }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched(prev => ({ ...prev, [name]: true }));
    setErrors(prev => ({ ...prev, [name]: validateField(name, value) }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFormData((prev) => ({ ...prev, featured_image: file }));

    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate all required fields
    const newErrors = {};
    const newTouched = {};
    Object.keys(REQUIRED_FIELDS).forEach(field => {
      newTouched[field] = true;
      const err = validateField(field, formData[field]);
      if (err) newErrors[field] = err;
    });
    setTouched(prev => ({ ...prev, ...newTouched }));
    setErrors(prev => ({ ...prev, ...newErrors }));

    if (Object.keys(newErrors).length > 0) {
      // Auto-open all sections that have errors
      const sectionsToOpen = {};
      Object.keys(newErrors).forEach(field => {
        if (FIELD_SECTION[field]) sectionsToOpen[FIELD_SECTION[field]] = true;
      });
      setExpandedSections(prev => ({ ...prev, ...sectionsToOpen }));
      toast.error('Please fix the highlighted fields before submitting');
      return;
    }

    setSubmitting(true);

    try {
        const submitData = new FormData();

    Object.entries(formData).forEach(([key, value]) => {
      if (value === null || value === undefined) return;

      if (value instanceof File) {
        submitData.append(key, value);
        return;
      }

      if (Array.isArray(value)) {
        value.forEach((item) => submitData.append(`${key}[]`, item));
        return;
      }

      submitData.append(key, value);
    });

      let response;
      if (isEditMode) {
        response = await adminService.updateProperty(propertyId, submitData);
      } else {
        response = await adminService.createProperty(submitData);
      }

      if (response.success) {
        toast.success(response.message || "Property saved successfully");
        navigate("/panel/properties");
      } else {
        // Backend returned success:false with optional errors object
        const backendErrors = response.errors || {};
        applyBackendErrors(backendErrors);
        toast.error(response.message || "Failed to save property. Please check the highlighted fields.");
      }
    } catch (error) {
      console.error("❌ Error saving property:", error);
      const data = error.response?.data;
      if (data && typeof data === 'object') {
        // DRF field-level errors: { field: ["msg", ...] } or { field: "msg" }
        const backendErrors = {};
        let hasFieldErrors = false;
        Object.entries(data).forEach(([key, val]) => {
          if (key === 'detail' || key === 'non_field_errors') return; // handled below
          const msg = Array.isArray(val) ? val[0] : val;
          if (msg && typeof msg === 'string') {
            backendErrors[key] = msg;
            hasFieldErrors = true;
          }
        });
        if (hasFieldErrors) {
          applyBackendErrors(backendErrors);
          toast.error("Please fix the errors highlighted in the form.");
        } else {
          // non_field_errors or detail message
          const msg = data.detail || (Array.isArray(data.non_field_errors) ? data.non_field_errors[0] : null) || "Failed to save property.";
          toast.error(msg);
        }
      } else {
        toast.error(error.message || "An unexpected error occurred. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Helper: apply backend errors to state and open affected accordion sections
  const applyBackendErrors = (backendErrors) => {
    if (!backendErrors || !Object.keys(backendErrors).length) return;
    setErrors(prev => ({ ...prev, ...backendErrors }));
    setTouched(prev => {
      const t = { ...prev };
      Object.keys(backendErrors).forEach(f => { t[f] = true; });
      return t;
    });
    const sectionsToOpen = {};
    Object.keys(backendErrors).forEach(field => {
      if (FIELD_SECTION[field]) sectionsToOpen[FIELD_SECTION[field]] = true;
    });
    if (Object.keys(sectionsToOpen).length) {
      setExpandedSections(prev => ({ ...prev, ...sectionsToOpen }));
    }
  };

  const toggleSection = (section) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const renderAccordionSection = (sectionKey, title, icon, content) => {
    const isExpanded = expandedSections[sectionKey];

    return (
      <div className={`accordion-section ${isExpanded ? "expanded" : ""}`}>
        <div
          className="accordion-header"
          onClick={() => toggleSection(sectionKey)}
        >
          <div className="accordion-title">
            {icon}
            <h3>{title}</h3>
          </div>
          {isExpanded ? <FiChevronUp size={20} /> : <FiChevronDown size={20} />}
        </div>

        {isExpanded && (
          <div className="accordion-content">{content}</div>
        )}
      </div>
    );
  };

  const totalPrice =
    (Number(formData.price_per_unit) || 0) *
    (Number(formData.total_units) || 0);

  if (loading) {
    return (
      <div className="admin-loading">
        <div className="admin-loading-spinner">Loading property...</div>
      </div>
    );
  }

  return (
    <div className="admin-cp-create-page">
      <div className="admin-cp-create-container">
        {/* Header */}
        <div className="create-cp-header">
          <button
            className="btn-back"
            onClick={() => navigate("/panel/properties")}
            type="button"
          >
            <FiArrowLeft size={18} />
            Back to Properties
          </button>
          <h1>{isEditMode ? "Edit Property" : "Add New Property"}</h1>
          <p>Fill in the details to {isEditMode ? "update the" : "create a new"} property listing</p>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Basic Information */}
          {renderAccordionSection(
            "basic",
            "Basic Information",
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 9L12 2L21 9V20C21 20.5304 20.7893 21.0391 20.4142 21.4142C20.0391 21.7893 19.5304 22 19 22H5C4.46957 22 3.96086 21.7893 3.58579 21.4142C3.21071 21.0391 3 20.5304 3 20V9Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>,
            <div className="form-grid">
              <div className="form-group full-width">
                <label>Property Name *</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  onBlur={handleBlur}
                  placeholder="e.g., DLF Garden City"
                  className={errors.name && touched.name ? 'error' : ''}
                />
                {errors.name && touched.name && <span className="error-message">{errors.name}</span>}
              </div>

              <div className="form-group full-width">
                <label>Builder / Developer Name *</label>
                <input
                  type="text"
                  name="builder_name"
                  value={formData.builder_name}
                  onChange={handleInputChange}
                  onBlur={handleBlur}
                  placeholder="e.g., DLF Limited"
                  className={errors.builder_name && touched.builder_name ? 'error' : ''}
                />
                {errors.builder_name && touched.builder_name && <span className="error-message">{errors.builder_name}</span>}
              </div>

              <div className="form-group full-width">
                <label>Address</label>
                <input
                  type="text"
                  name="address"
                  value={formData.address}
                  onChange={handleInputChange}
                  placeholder="Street address"
                />
              </div>

              <div className="form-group">
                <label>City *</label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleInputChange}
                  onBlur={handleBlur}
                  placeholder="e.g., Bangalore"
                  className={errors.city && touched.city ? 'error' : ''}
                />
                {errors.city && touched.city && <span className="error-message">{errors.city}</span>}
              </div>

              <div className="form-group">
                <label>State</label>
                <input
                  type="text"
                  name="state"
                  value={formData.state}
                  onChange={handleInputChange}
                  placeholder="e.g., Karnataka"
                />
              </div>

              <div className="form-group">
                <label>Country</label>
                <input
                  type="text"
                  name="country"
                  value={formData.country}
                  onChange={handleInputChange}
                  placeholder="e.g., India"
                />
              </div>

              <div className="form-group">
                <label>Locality</label>
                <input
                  type="text"
                  name="locality"
                  value={formData.locality}
                  onChange={handleInputChange}
                  placeholder="e.g., Whitefield"
                />
              </div>

              <div className="form-group">
                <label>Pincode</label>
                <input
                  type="text"
                  name="pincode"
                  value={formData.pincode}
                  onChange={handleInputChange}
                  placeholder="e.g., 560001"
                  maxLength="6"
                />
              </div>

              <div className="form-group">
                <label>Latitude</label>
                <input
                  type="text"
                  name="latitude"
                  value={formData.latitude}
                  onChange={handleInputChange}
                  placeholder="e.g., 12.9716"
                />
              </div>

              <div className="form-group">
                <label>Longitude</label>
                <input
                  type="text"
                  name="longitude"
                  value={formData.longitude}
                  onChange={handleInputChange}
                  placeholder="e.g., 77.5946"
                />
              </div>

              <div className="form-group">
                <label>Property Type *</label>
                <select
                  name="property_type"
                  value={formData.property_type}
                  onChange={handleInputChange}
                  onBlur={handleBlur}
                  className={errors.property_type && touched.property_type ? 'error' : ''}
                >
                  <option value="">Select Type</option>
                  {propertyTypes.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                {errors.property_type && touched.property_type && <span className="error-message">{errors.property_type}</span>}
              </div>

              <div className="form-group full-width">
                <label>Custom Slug (optional)</label>
                <input
                  type="text"
                  name="slug"
                  value={formData.slug}
                  onChange={handleInputChange}
                  placeholder="URL slug, auto if blank"
                />
              </div>

              <div className="form-group full-width">
                <label>Description</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Property description..."
                  rows="4"
                />
              </div>
            </div>
          )}

          {/* Featured Image */}
          {renderAccordionSection(
            "image",
            "Featured Image",
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2"/><circle cx="8.5" cy="8.5" r="1.5" stroke="currentColor" strokeWidth="2"/><path d="M21 15L16 10L5 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>,
            <div className="form-grid">
              <div className="form-group full-width">
                <label>Upload Featured Image</label>
                <input type="file" accept="image/*" onChange={handleFileChange} />
                {imagePreview && (
                  <div className="image-preview">
                    <img
                      src={imagePreview}
                      alt="Featured"
                      style={{
                        maxWidth: "300px",
                        marginTop: "10px",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Shares & Pricing */}
          {renderAccordionSection(
            "pricing",
            "Shares & Pricing",
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2Z" stroke="currentColor" strokeWidth="2"/><path d="M15 9.5C15 8.11929 13.6569 7 12 7C10.3431 7 9 8.11929 9 9.5C9 10.8807 10.3431 12 12 12C13.6569 12 15 13.1193 15 14.5C15 15.8807 13.6569 17 12 17C10.3431 17 9 15.8807 9 14.5M12 6V7M12 17V18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>,
            <div className="form-grid">
              <div className="form-group">
                <label>Total Shares *</label>
                <input
                  type="number"
                  name="total_units"
                  value={formData.total_units}
                  onChange={handleInputChange}
                  placeholder="e.g., 1000"
                  min="1"
                  required
                />
                <small className="hint">Total number of shares available for this property</small>
              </div>

              <div className="form-group">
                <label>Available Shares</label>
                <input
                  type="number"
                  name="available_units"
                  value={formData.available_units}
                  onChange={handleInputChange}
                  placeholder="e.g., 750"
                  min="0"
                />
                <small className="hint">Shares currently available for investment</small>
              </div>

              <div className="form-group">
                <label>Price Per Share (₹) *</label>
                <input
                  type="number"
                  name="price_per_unit"
                  value={formData.price_per_unit}
                  onChange={handleInputChange}
                  placeholder="e.g., 10000"
                  min="1"
                  step="0.01"
                  required
                />
                <small className="hint">Price of one share</small>
              </div>

              <div className="form-group">
                <label>Total Property Value (₹)</label>
                <input type="number" value={totalPrice || ""} readOnly />
                <small className="hint">
                  Auto-calculated = Price per share × Total shares
                </small>
              </div>

              <div className="form-group">
                <label>Minimum Investment (₹) *</label>
                <input
                  type="number"
                  name="minimum_investment"
                  value={formData.minimum_investment}
                  onChange={handleInputChange}
                  onBlur={handleBlur}
                  placeholder="e.g., 50000"
                  min="1"
                  step="0.01"
                  className={errors.minimum_investment && touched.minimum_investment ? 'error' : ''}
                />
                <small className="hint">Minimum amount an investor can invest</small>
                {errors.minimum_investment && touched.minimum_investment && <span className="error-message">{errors.minimum_investment}</span>}
              </div>

              <div className="form-group">
                <label>Maximum Investment (₹)</label>
                <input
                  type="number"
                  name="maximum_investment"
                  value={formData.maximum_investment}
                  onChange={handleInputChange}
                  onBlur={handleBlur}
                  placeholder="e.g., 5000000"
                  min="0"
                  step="0.01"
                  className={errors.maximum_investment && touched.maximum_investment ? 'error' : ''}
                />
                <small className="hint">Maximum amount per investor (optional)</small>
                {errors.maximum_investment && touched.maximum_investment && <span className="error-message">{errors.maximum_investment}</span>}
              </div>

              <div className="form-group">
                <label>Target Funding Amount (₹) *</label>
                <input
                  type="number"
                  name="target_amount"
                  value={formData.target_amount}
                  onChange={handleInputChange}
                  onBlur={handleBlur}
                  placeholder="e.g., 10000000"
                  min="1"
                  step="0.01"
                  className={errors.target_amount && touched.target_amount ? 'error' : ''}
                />
                <small className="hint">Total funding goal for this property</small>
                {errors.target_amount && touched.target_amount && <span className="error-message">{errors.target_amount}</span>}
              </div>

              <div className="form-group">
                <label>Current Funded Amount (₹)</label>
                <input
                  type="number"
                  name="funded_amount"
                  value={formData.funded_amount}
                  onChange={handleInputChange}
                  placeholder="Auto-calculated from investments"
                  min="0"
                  step="0.01"
                />
                <small className="hint">Leave blank for auto-calculation</small>
              </div>

              <div className="form-group">
                <label>Property Area (sq ft)</label>
                <input
                  type="number"
                  name="total_area"
                  value={formData.total_area}
                  onChange={handleInputChange}
                  placeholder="e.g., 5000"
                  min="0"
                  step="0.01"
                />
                <small className="hint">Total built-up area (optional)</small>
              </div>
            </div>
          )}

          {/* Returns & Tenure */}
          {renderAccordionSection(
            "returns",
            "Returns & Tenure",
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M23 6L13.5 15.5L8.5 10.5L1 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M17 6H23V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>,
            <div className="form-grid">
              {/* <div className="form-group">
                <label>Expected IRR (%)</label>
                <input
                  type="number"
                  name="expected_return_percentage"
                  value={formData.expected_return_percentage}
                  onChange={handleInputChange}
                  placeholder="e.g., 13.5"
                  min="0"
                  max="100"
                  step="0.01"
                />
              </div>

              <div className="form-group">
                <label>Gross Yield (%)</label>
                <input
                  type="number"
                  name="gross_yield"
                  value={formData.gross_yield}
                  onChange={handleInputChange}
                  placeholder="e.g., 7.5"
                  min="0"
                  max="100"
                  step="0.01"
                />
              </div> */}

              <div className="form-group">
                <label>Potential Gain (%)</label>
                <input
                  name="potential_gain"
                  value={formData.potential_gain}
                  onChange={handleInputChange}
                  placeholder="e.g., 25.5"
                  min="0"
                  max="100"
                  step="0.01"
                />
              </div>

              <div className="form-group">
                <label>Target Hold Period (months)</label>
                <input
                  type="number"
                  name="expected_return_period"
                  value={formData.expected_return_period}
                  onChange={handleInputChange}
                  placeholder="e.g., 36"
                  min="1"
                />
              </div>

              <div className="form-group">
                <label>Subscription (%)</label>
                <input
                  name="expected_return_percentage"
                  value={formData.expected_return_percentage}
                  onChange={handleInputChange}
                  placeholder="e.g., 13.5"
                  min="0"
                  max="100"
                  step="0.01"
                />
              </div>

              <div className="form-group">
                <label>Project Duration (months) *</label>
                <input
                  type="number"
                  name="project_duration"
                  value={formData.project_duration}
                  onChange={handleInputChange}
                  onBlur={handleBlur}
                  placeholder="e.g., 48"
                  min="1"
                  className={errors.project_duration && touched.project_duration ? 'error' : ''}
                />
                {errors.project_duration && touched.project_duration && <span className="error-message">{errors.project_duration}</span>}
              </div>
            </div>
          )}

          {/* Important Dates */}
          {renderAccordionSection(
            "dates",
            "Important Dates",
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2"/><path d="M16 2V6M8 2V6M3 10H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>,
            <div className="form-grid">
              <div className="form-group">
                <label>Launch Date</label>
                <input
                  type="date"
                  name="launch_date"
                  value={formData.launch_date}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-group">
                <label>Funding Start Date</label>
                <input
                  type="date"
                  name="funding_start_date"
                  value={formData.funding_start_date}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-group">
                <label>Funding End Date</label>
                <input
                  type="date"
                  name="funding_end_date"
                  value={formData.funding_end_date}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-group">
                <label>Possession Date</label>
                <input
                  type="date"
                  name="possession_date"
                  value={formData.possession_date}
                  onChange={handleInputChange}
                />
              </div>
            </div>
          )}

          {/* SEO Metadata */}
          {renderAccordionSection(
            "seo",
            "SEO Metadata",
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/><path d="M21 21L16.65 16.65" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>,
            <div className="form-grid">
              <div className="form-group full-width">
                <label>Meta Title</label>
                <input
                  type="text"
                  name="meta_title"
                  value={formData.meta_title}
                  onChange={handleInputChange}
                  placeholder="SEO title"
                />
              </div>

              <div className="form-group full-width">
                <label>Meta Description</label>
                <textarea
                  name="meta_description"
                  value={formData.meta_description}
                  onChange={handleInputChange}
                  placeholder="SEO description"
                  rows="2"
                />
              </div>
            </div>
          )}

          {/* Status & Visibility */}
          {/* <div className="form-section">
            <h3 className="section-title">Status & Visibility</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Property Status</label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleInputChange}
                >
                  <option value="draft">Draft</option>
                  <option value="pending_approval">Pending Approval</option>
                  <option value="approved">Approved</option>
                  <option value="live">Live</option>
                  <option value="funding">Funding</option>
                  <option value="funded">Fully Funded</option>
                  <option value="under_construction">Under Construction</option>
                  <option value="completed">Completed</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="is_featured"
                    checked={formData.is_featured}
                    onChange={handleInputChange}
                  />
                  <span>Mark as Featured Property</span>
                </label>
              </div>

              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="is_published"
                    checked={formData.is_published}
                    onChange={handleInputChange}
                  />
                  <span>Published (visible to investors)</span>
                </label>
              </div>

              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="is_public_sale"
                    checked={formData.is_public_sale}
                    onChange={handleInputChange}
                  />
                  <span>Public Sale Enabled</span>
                </label>
              </div>

              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="is_presale"
                    checked={formData.is_presale}
                    onChange={handleInputChange}
                  />
                  <span>Presale Phase</span>
                </label>
              </div>
            </div>
          </div> */}

          {/* Actions */}
          <div className="form-actions">
            <button
              type="button"
              className="btn-cancel"
              onClick={() => navigate("/panel/properties")}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn-submit" disabled={submitting}>
              {submitting
                ? isEditMode
                  ? "Updating..."
                  : "Creating..."
                : isEditMode
                ? "Update Property"
                : "Create Property"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AdminPropertyForm;
