import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../contexts/AuthContext";
import propertyService from "../services/propertyService";
import "../styles/PropertyCard.css";

const PropertyCard = ({ property }) => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [isFavorite, setIsFavorite] = useState(false);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    const wishlist = JSON.parse(localStorage.getItem("wishlist") || "[]");
    setIsFavorite(wishlist.some((item) => item.id === property.id));
  }, [property.id]);

  const handleExpressInterest = async () => {
    if (!isAuthenticated) {
      toast.error("Please login to express interest");
      navigate("/login");
      return;
    }
    setShowModal(true);
  };

  const confirmInterest = async () => {
    try {
      const response = await propertyService.expressInterest(property.id, 1);
      if (response.success) {
        toast.success(response.message);
        setShowModal(false);
      }
    } catch (error) {
      toast.error(error.message || "Failed to express interest");
    }
  };

  const handleWishlistToggle = (e) => {
    e.stopPropagation();
    const wishlist = JSON.parse(localStorage.getItem("wishlist") || "[]");
    if (isFavorite) {
      const updated = wishlist.filter((item) => item.id !== property.id);
      localStorage.setItem("wishlist", JSON.stringify(updated));
      setIsFavorite(false);
      toast.success("Removed from wishlist");
    } else {
      localStorage.setItem("wishlist", JSON.stringify([...wishlist, property]));
      setIsFavorite(true);
      toast.success("Added to wishlist");
    }
  };

  const propertyTypeLabel = {
    residential: "Residential",
    commercial: "Commercial",
    land: "Plots",
  }[property.property_type] ||
    (property.property_type
      ? property.property_type.charAt(0).toUpperCase() + property.property_type.slice(1)
      : "Property");

  const imageUrl =
    property.image ||
    property.images?.[0] ||
    property.primary_image ||
    property.featured_image ||
    "https://via.placeholder.com/480x280?text=No+Image";

  return (
    <>
      <div className="property-card" onClick={() => navigate(`/properties/${property.id}`)}>
        {/* Image */}
        <div className="property-image-wrap">
          <img
            src={imageUrl}
            alt={property.name}
            className="property-image"
            onError={(e) => {
              e.target.src = "https://via.placeholder.com/480x280?text=No+Image";
            }}
          />
          <span className="type-badge">{propertyTypeLabel}</span>
          <div className="card-actions">
            <button
              className={`action-btn ${isFavorite ? "active" : ""}`}
              onClick={handleWishlistToggle}
              title={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
            >
              {isFavorite ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.84 4.61C19.82 3.59 18.46 3 17 3C15.54 3 14.18 3.59 13.16 4.61L12 5.77L10.84 4.61C8.72 2.49 5.28 2.49 3.16 4.61C1.04 6.73 1.04 10.17 3.16 12.29L12 21.13L20.84 12.29C22.96 10.17 22.96 6.73 20.84 4.61Z"/>
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M20.84 4.61C19.82 3.59 18.46 3 17 3C15.54 3 14.18 3.59 13.16 4.61L12 5.77L10.84 4.61C8.72 2.49 5.28 2.49 3.16 4.61C1.04 6.73 1.04 10.17 3.16 12.29L12 21.13L20.84 12.29C22.96 10.17 22.96 6.73 20.84 4.61Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="property-content">
          <h3 className="property-name">{property.name || property.title}</h3>
          <p className="property-location">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="loc-icon">
              <path d="M21 10C21 17 12 23 12 23C12 23 3 17 3 10C3 7.61305 3.94821 5.32387 5.63604 3.63604C7.32387 1.94821 9.61305 1 12 1C14.3869 1 16.6761 1.94821 18.364 3.63604C20.0518 5.32387 21 7.61305 21 10Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="12" cy="10" r="3" stroke="currentColor" strokeWidth="2"/>
            </svg>
            {property.location || `${property.city || ""}${property.state ? `, ${property.state}` : ""}`}
          </p>

          <div className="property-stats">
            <div className="stat-box">
              <span className="stat-label">Min. Investment</span>
              <span className="stat-val">₹{Number(property.minimum_investment)?.toLocaleString("en-IN") || "—"}</span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Total Shares</span>
              <span className="stat-val">{property.total_units ?? "—"}</span>
            </div>
            <div className="stat-box highlight-box">
              <span className="stat-label">Potential Growth</span>
              <span className="stat-val highlight-val">{property.potential_gain ?? "—"}</span>
            </div>
          </div>

          <div className="property-footer">
            <button
              className="btn-interest"
              onClick={(e) => {
                e.stopPropagation();
                handleExpressInterest();
              }}
            >
              Express Interest
            </button>
            <button
              className="btn-explore"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/properties/${property.id}`);
              }}
            >
              Explore
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M5 12H19M13 6L19 12L13 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Express Interest Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            <h3>Express Interest</h3>
            <p>Our team will contact you shortly about <strong>{property.name}</strong>.</p>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn-confirm" onClick={confirmInterest}>Confirm</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PropertyCard;
