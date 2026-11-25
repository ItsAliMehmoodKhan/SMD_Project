/**
 * Full-screen confetti burst played with Lottie (lottie-react-native).
 * The animation file assets/lottie/confetti.json was made for this app.
 * Celebration.web.tsx is used on web instead.
 */
import LottieView from 'lottie-react-native';
import { StyleSheet, View } from 'react-native';

export function Celebration() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LottieView
        source={require('../../../assets/lottie/confetti.json')}
        autoPlay
        loop={false}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
