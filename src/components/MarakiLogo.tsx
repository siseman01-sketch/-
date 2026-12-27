interface MarakiLogoProps {
  className?: string;
  size?: number;
  variant?: 'dark' | 'light';
}

export function MarakiLogo({ className = '', size = 32, variant = 'dark' }: MarakiLogoProps) {
  const shieldFill = variant === 'dark' ? '#0B1D3A' : '#FFFFFF';
  const roofStroke = '#C49A3A';
  const homeFill = variant === 'dark' ? '#FFFFFF' : '#0B1D3A';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Protective Shield */}
      <path
        d="M20 2.5L5.5 8.5V19.2C5.5 28.4 11.7 35.9 20 38C28.3 35.9 34.5 28.4 34.5 19.2V8.5L20 2.5Z"
        fill={shieldFill}
        stroke={roofStroke}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* House Roof Emblem */}
      <path
        d="M11.5 19.2L20 12.2L28.5 19.2"
        stroke={roofStroke}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* House Body & Protected Family Arch */}
      <path
        d="M14.2 19.2V27.2C14.2 27.75 14.65 28.2 15.2 28.2H24.8C25.35 28.2 25.8 27.75 25.8 27.2V19.2"
        stroke={homeFill}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Subtle Family Protection Silhouette (Parent & Child Hearth) */}
      <circle cx="18.3" cy="21.4" r="1.45" fill={roofStroke} />
      <circle cx="22.1" cy="22.4" r="1.1" fill={homeFill} />
      <path
        d="M16.2 26.8C16.2 24.9 17.1 23.7 18.3 23.7C19.5 23.7 20.4 24.9 20.4 26.8"
        fill={roofStroke}
      />
      <path
        d="M20.6 26.8C20.6 25.4 21.3 24.5 22.1 24.5C22.9 24.5 23.6 25.4 23.6 26.8"
        fill={homeFill}
      />
    </svg>
  );
}
