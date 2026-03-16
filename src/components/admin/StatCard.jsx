import React from 'react';
import '../../styles/admin/StatCard.css';

// Map a hex color to a lighter tint used for the icon background
const toTint = (hex) => {
  // Return a CSS color-mix or just use a fixed opacity approach via inline style
  return hex + '18'; // Append 18 = ~10% opacity in hex
};

const StatCard = ({ icon, label, value, trend, trendValue, color = '#6366f1' }) => {
  return (
    <div
      className="stat-card"
      style={{
        '--stat-color': color,
        '--stat-bg': toTint(color),
      }}
    >
      <div className="stat-card-icon">
        {icon}
      </div>
      <div className="stat-card-content">
        <span className="stat-card-label">{label}</span>
        <span className="stat-card-value">{value}</span>
        {trend && (
          <span className={`stat-card-trend ${trend === 'up' ? 'positive' : 'negative'}`}>
            {trend === 'up' ? '↑' : '↓'} {trendValue}
          </span>
        )}
      </div>
    </div>
  );
};

export default StatCard;
