import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/modal-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { EMPTY_GROUP_INFO, useGroupInfoStore, type GroupInfo } from '@/features/school/group-info-store';
import { useTrip } from '@/features/trips/queries';

/** Okul / grup gezisi bilgileri: öğretmen, kalınan yer, buluşma noktası ve saati. Yalnızca bu telefonda saklanır. */
export default function GroupInfoScreen() {
  const { t } = useTranslation();
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { data: trip } = useTrip(tripId);
  const saved = useGroupInfoStore((s) => s.byTrip[tripId]);
  const save = useGroupInfoStore((s) => s.save);
  const [info, setInfo] = useState<GroupInfo>(saved ?? EMPTY_GROUP_INFO);
  const set = (patch: Partial<GroupInfo>) => setInfo((v) => ({ ...v, ...patch }));

  return (
    <Screen
      footer={
        <Button
          title={t('school.save')}
          onPress={() => {
            save(tripId, {
              teacherName: info.teacherName.trim(),
              teacherPhone: info.teacherPhone.trim(),
              hotel: info.hotel.trim(),
              meetingPoint: info.meetingPoint.trim(),
              meetingTime: info.meetingTime.trim(),
              notes: info.notes.trim(),
            });
            router.back();
          }}
        />
      }>
      <ModalHeader title={t('school.groupInfo')} subtitle={trip?.title} />
      <TextField label={t('school.teacherName')} value={info.teacherName} onChangeText={(teacherName) => set({ teacherName })} maxLength={60} />
      <TextField label={t('school.teacherPhone')} value={info.teacherPhone} onChangeText={(teacherPhone) => set({ teacherPhone })} keyboardType="phone-pad" maxLength={32} />
      <TextField label={t('school.hotel')} value={info.hotel} onChangeText={(hotel) => set({ hotel })} maxLength={160} />
      <TextField label={t('school.meetingPoint')} value={info.meetingPoint} onChangeText={(meetingPoint) => set({ meetingPoint })} maxLength={120} />
      <TextField label={t('school.meetingTime')} value={info.meetingTime} onChangeText={(meetingTime) => set({ meetingTime })} placeholder="08:30" maxLength={40} />
      <TextField label={t('school.notes')} value={info.notes} onChangeText={(notes) => set({ notes })} multiline maxLength={500} />
      <Text variant="caption" color="textMuted">
        {t('school.offlineNote')}
      </Text>
    </Screen>
  );
}
