import React from 'react';
import { ITEMS } from '../data/items';

interface ItemIconProps {
  itemId: string;
  size?: number;
}

export const ItemIcon: React.FC<ItemIconProps> = ({ itemId, size = 26 }) => {
  const item = ITEMS[itemId];
  if (!item) return null;

  if (item.category === 'tool') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="10.5" y="7" width="3" height="14" rx="0.5" fill="#8b5a2b" />
        <path d="M4 7C6.5 4 17.5 4 20 7L18 9.5C15.5 7.5 8.5 7.5 6 9.5L4 7Z" fill={item.color} stroke={item.accentColor || '#fff'} strokeWidth="1" />
      </svg>
    );
  }

  if (item.category === 'weapon') {
    if (item.isRanged) {
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <rect x="3" y="9" width="15" height="5" rx="1" fill={item.color} />
          <rect x="12" y="10" width="9" height="3" rx="0.5" fill={item.accentColor || '#38bdf8'} />
          <rect x="6" y="14" width="4" height="6" rx="0.5" fill="#1e293b" />
        </svg>
      );
    }
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M18 3L21 6L10 17L7 14L18 3Z" fill={item.color} stroke={item.accentColor || '#fff'} strokeWidth="1" />
        <path d="M5 13L11 19" stroke={item.accentColor || '#eab308'} strokeWidth="2.5" strokeLinecap="square" />
        <path d="M4 20L7 17" stroke="#7c4a21" strokeWidth="3" strokeLinecap="square" />
      </svg>
    );
  }

  if (item.category === 'armor') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path
          d="M5 5L9 4L12 7L15 4L19 5L21 10L18 11V20H6V11L3 10L5 5Z"
          fill={item.color}
          stroke={item.accentColor || '#fff'}
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (item.category === 'consumable') {
    if (itemId === 'apple') {
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="13.5" r="6.5" fill={item.color} />
          <path d="M12 7V4" stroke="#78350f" strokeWidth="2" />
          <path d="M12 6C14.5 4 16.5 5 16 7C14 7.5 12.5 7 12 6Z" fill="#84cc16" />
        </svg>
      );
    }
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="9.5" y="3" width="5" height="4" fill="#cbd5e1" />
        <path d="M8 8H16L18 14V20H6V14L8 8Z" fill={item.color} stroke="#fbcfe8" strokeWidth="1.2" />
      </svg>
    );
  }

  if (item.category === 'trophy') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <polygon points="12,3 20,9 17,20 7,20 4,9" fill={item.color} stroke="#fef08a" strokeWidth="1.5" />
      </svg>
    );
  }

  if (itemId === 'decor_torch') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="10.5" y="10" width="3" height="11" fill="#7c4a21" />
        <rect x="9" y="5" width="6" height="6" fill="#f97316" />
        <rect x="10.5" y="6" width="3" height="3" fill="#fef08a" />
      </svg>
    );
  }

  if (itemId === 'decor_crystal_pillar') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <polygon points="12,2 17,12 15,21 9,21 7,12" fill={item.color} stroke="#f0abfc" strokeWidth="1.2" />
      </svg>
    );
  }

  if (item.category === 'material') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <polygon points="12,3 20,8 18,18 6,18 4,8" fill={item.color} stroke={item.accentColor || '#e2e8f0'} strokeWidth="1.3" />
      </svg>
    );
  }

  // Voxel block cube icon
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <polygon points="12,3 21,7.5 12,12 3,7.5" fill={item.color} />
      <polygon points="3,7.5 12,12 12,21 3,16.5" fill={item.color} opacity="0.82" />
      <polygon points="21,7.5 12,12 12,21 21,16.5" fill={item.color} opacity="0.65" />
      <polygon points="12,3 21,7.5 21,16.5 12,21 3,16.5 3,7.5" stroke="rgba(255,255,255,0.28)" strokeWidth="1" fill="none" />
    </svg>
  );
};
