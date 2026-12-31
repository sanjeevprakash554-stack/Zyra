import { useEffect, useState } from 'react';

function getInitials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'EM'
  );
}

export default function EmployeeAvatar({ name = '', src = '', size = 'md' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const cls = size === 'lg' ? 'admin-avatar-lg' : size === 'sm' ? 'admin-avatar-img' : 'mini-avatar';
  const fallbackCls = size === 'lg' ? 'admin-avatar-lg' : 'mini-avatar';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name || 'Employee'}
        className={cls}
        onError={() => setFailed(true)}
      />
    );
  }

  return <div className={fallbackCls}>{getInitials(name)}</div>;
}
