import { ReactNode } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type AuthShellProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  showProducer?: boolean;
};

export default function AuthShell({
  title,
  subtitle,
  children,
  showProducer = true,
}: AuthShellProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
      >
        <View style={styles.form}>
          <Text style={styles.applicationName}>
            bistTrade
          </Text>

          <Text style={styles.title}>
            {title}
          </Text>

          {subtitle ? (
            <Text style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}

          {children}
        </View>

        {showProducer ? (
          <Text style={styles.producer}>
            Produced by Erdal Deniz Özbey
          </Text>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f7f8fa",
  },
  container: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  form: {
    width: "100%",
  },
  applicationName: {
    fontSize: 36,
    fontWeight: "800",
    color: "#111111",
    marginBottom: 10,
  },
  title: {
    fontSize: 23,
    fontWeight: "600",
    color: "#353535",
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: "#666666",
    marginBottom: 22,
  },
  producer: {
    position: "absolute",
    right: 18,
    bottom: 12,
    fontSize: 11,
    color: "#888888",
  },
});