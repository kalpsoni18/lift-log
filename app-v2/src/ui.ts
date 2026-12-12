import { Alert, Platform } from 'react-native';

export const BLUE = '#1f5fbf';

export const confirmDialog = (title: string, msg: string, ok: () => void, label = 'OK') =>
  Platform.OS === 'web'
    ? window.confirm(title + '\n' + msg) && ok()
    : Alert.alert(title, msg, [{ text: 'Cancel', style: 'cancel' }, { text: label, onPress: ok }]);
