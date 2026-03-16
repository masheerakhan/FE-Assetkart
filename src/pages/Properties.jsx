import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import propertyService from '../services/propertyService';
import PropertyCard from '../components/PropertyCard';
import '../styles/Properties.css';

const Properties = () => {
  const navigate = useNavigate();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterOptions, setFilterOptions] = useState({
    cities: [],
    builders: [],
    property_types: []
  });
  const [filters, setFilters] = useState({
    status: 'public_sale',
    city: '',
    builder_name: '',
    property_type: '',
    search: '',
    sort_by: 'default', 
  });

  // Fetch filter options on mount
  useEffect(() => {
    fetchFilterOptions();
  }, []);

  // Fetch properties when filters change
  useEffect(() => {
    fetchProperties();
  }, [filters]);

  const fetchFilterOptions = async () => {
    try {
      const response = await propertyService.getFilterOptions();
      if (response.success) {
        setFilterOptions(response.data);
      }
    } catch (error) {
      console.error('Error fetching filter options:', error);
      toast.error('Failed to load filter options');
    }
  };

  const fetchProperties = async () => {
    setLoading(true);
    try {
      const data = await propertyService.getProperties(filters);
      setProperties(data.results || data); // Handle both paginated and non-paginated responses
    } catch (error) {
      toast.error(error.message || 'Failed to load properties');
      console.error('Error fetching properties:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: prev[key] === value ? '' : value // Toggle off if clicking same filter
    }));
  };

  const clearFilters = () => {
    setFilters({
      status: 'public_sale',
      city: '',
      builder_name: '',
      property_type: '',
      search: '',
      sort_by: 'default',  // ← ADD THIS
    });
  };

  const handleSearch = (e) => {
    setFilters(prev => ({
      ...prev,
      search: e.target.value
    }));
  };

  const hasActiveFilters = filters.city || filters.property_type;

  return (
    <div className="properties-page">

      {/* Top bar: title + search + sort */}
      <div className="properties-topbar">
        <div className="properties-topbar-inner">
          <div className="topbar-title-group">
            <h1>Investment Opportunities</h1>
            <span className="topbar-count">{properties.length} properties</span>
          </div>
          <div className="search-sort-bar">
            <div className="search-box">
              <svg className="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/>
                <path d="M21 21L16.65 16.65" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
              <input
                type="text"
                placeholder="Search by property, builder, location…"
                value={filters.search}
                onChange={handleSearch}
              />
              {filters.search && (
                <button className="search-clear-btn" onClick={() => setFilters(p => ({ ...p, search: '' }))}>✕</button>
              )}
            </div>
            <select
              className="sort-dropdown"
              value={filters.sort_by}
              onChange={(e) => setFilters(prev => ({ ...prev, sort_by: e.target.value }))}
            >
              <option value="default">Featured</option>
              <option value="price_low">Price: Low → High</option>
              <option value="price_high">Price: High → Low</option>
              <option value="yield_high">Yield: High → Low</option>
              <option value="irr_high">IRR: High → Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <div className="properties-filter-bar">
        <div className="filter-bar-inner">
          {/* Status tabs */}
          <div className="filter-status-tabs">
            <button
              className={`filter-status-tab ${filters.status === 'public_sale' ? 'active' : ''}`}
              onClick={() => setFilters(prev => ({ ...prev, status: 'public_sale' }))}
            >
              <span className="status-dot live" />
              Live
            </button>
            <button
              className={`filter-status-tab ${filters.status === 'presale' ? 'active' : ''}`}
              onClick={() => setFilters(prev => ({ ...prev, status: 'presale' }))}
            >
              <span className="status-dot soon" />
              Coming Soon
            </button>
          </div>

          {(filterOptions.property_types.length > 0 || filterOptions.cities.length > 0) && (
            <div className="filter-bar-divider" />
          )}

          {/* Property type chips */}
          {filterOptions.property_types.length > 0 && (
            <div className="filter-bar-group">
              <span className="filter-bar-label">Type</span>
              <div className="filter-bar-chips">
                {filterOptions.property_types.map(type => (
                  <button
                    key={type.value}
                    className={`fbar-chip ${filters.property_type === type.value ? 'active' : ''}`}
                    onClick={() => handleFilterChange('property_type', type.value)}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filterOptions.cities.length > 0 && (
            <div className="filter-bar-group">
              <span className="filter-bar-label">City</span>
              <div className="filter-bar-chips">
                {filterOptions.cities.map(city => (
                  <button
                    key={city}
                    className={`fbar-chip ${filters.city === city ? 'active' : ''}`}
                    onClick={() => handleFilterChange('city', city)}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>
          )}

          {hasActiveFilters && (
            <button className="filter-bar-clear" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Properties grid */}
      <div className="properties-content">
        {loading ? (
          <div className="loading-container">
            <div className="loading-spinner" />
          </div>
        ) : properties.length === 0 ? (
          <div className="no-properties">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="1.5">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            <p>No properties found matching your criteria.</p>
          </div>
        ) : (
          <div className="properties-grid">
            {properties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

export default Properties;