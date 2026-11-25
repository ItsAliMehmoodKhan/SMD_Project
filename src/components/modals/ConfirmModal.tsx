/** Simple yes/no dialog (works the same on Android, iOS and web, unlike Alert). */
import { StyleSheet, Text } from 'react-native';

import { colors } from '@/theme/colors';

import { AppButton } from '../ui/AppButton';
import { GameModal } from './GameModal';

interface Props {
  visible: boolean;
  title: string;
  message: string;
  confirmText: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({ visible, title, message, confirmText, onConfirm, onCancel }: Props) {
  return (
    <GameModal
      visible={visible}
      title={title}
      onRequestClose={onCancel}
      footer={
        <>
          <AppButton title={confirmText} variant="danger" onPress={onConfirm} />
          <AppButton title="Cancel" variant="ghost" onPress={onCancel} />
        </>
      }>
      <Text style={styles.msg}>{message}</Text>
    </GameModal>
  );
}

const styles = StyleSheet.create({ msg: { color: colors.textDim, fontSize: 15, textAlign: 'center' } });
