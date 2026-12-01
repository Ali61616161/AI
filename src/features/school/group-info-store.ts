import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Okul / grup gezisinin pratik bilgileri. Yalnızca bu telefonda saklanır; internet olmadan da görünür. */
export type GroupInfo = {
  teacherName: string;
  teacherPhone: string;
  hotel: string;
  meetingPoint: string;
  meetingTime: string;
  notes: string;
};

export const EMPTY_GROUP_INFO: GroupInfo = { teacherName: '', teacherPhone: '', hotel: '', meetingPoint: '', meetingTime: '', notes: '' };

type State = {
  byTrip: Record<string, GroupInfo>;
  save: (tripId: string, info: GroupInfo) => void;
};

export const useGroupInfoStore = create<State>()(
  persist(
    (set) => ({
      byTrip: {},
      save: (tripId, info) => set((s) => ({ byTrip: { ...s.byTrip, [tripId]: info } })),
    }),
    { name: 'yola.groupInfo', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** Kartta gösterilecek bir şey var mı? */
export const hasGroupInfo = (info: GroupInfo | undefined): info is GroupInfo => Boolean(info && Object.values(info).some((v) => v.trim()));

/** Telefon numarasını arama bağlantısı için sadeleştirir ("+43 660 123 45" → "+4366012345"). */
export const dialable = (phone: string) => phone.replace(/[^\d+]/g, '');
