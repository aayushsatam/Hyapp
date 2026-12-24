import { useEffect, useState } from 'react';
import type { DeviceType } from '../types';
import { getDeviceTypeFromWidth } from '../utils/chatLogic';

export function useDeviceType(): DeviceType {
  const [device, setDevice] = useState<DeviceType>(() =>
    typeof window === 'undefined' ? 'desktop' : getDeviceTypeFromWidth(window.innerWidth)
  );

  useEffect(() => {
    const handleResize = () => {
      setDevice(getDeviceTypeFromWidth(window.innerWidth));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return device;
}
