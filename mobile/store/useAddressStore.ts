import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeliveryInfo } from '../domain/entities/delivery';

interface AddressState {
  addresses: DeliveryInfo[];
  setAddresses: (addresses: DeliveryInfo[]) => void;
  clearAddress: () => void;
}

export const useAddressStore = create<AddressState>()(
  persist(
    (set) => ({
      addresses: [],
      setAddresses: (addresses) => set({ addresses }),
      clearAddress: () => set({ addresses: [] }),
    }),
    {
      name: 'siwabeetle-address-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
