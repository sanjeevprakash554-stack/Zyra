import { BRAND } from '../../config/brand';

export default function BrandLogo({ label = BRAND.NAME, style }) {
  return (
    <div className="brand" style={style}>
      <span className="logo">{BRAND.LOGO_LETTER}</span>
      <span>{label}</span>
    </div>
  );
}
