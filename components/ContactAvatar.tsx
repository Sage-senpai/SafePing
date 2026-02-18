import React from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import Colors from "@/constants/colors";

interface ContactAvatarProps {
  initials: string;
  color: string;
  name: string;
  size?: number;
  onPress?: () => void;
  onLongPress?: () => void;
}

export default function ContactAvatar({
  initials,
  color,
  name,
  size = 48,
  onPress,
  onLongPress,
}: ContactAvatarProps) {
  const content = (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.avatar,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color + "20",
            borderColor: color + "40",
          },
        ]}
      >
        <Text
          style={[
            styles.initials,
            {
              fontSize: size * 0.35,
              color,
            },
          ]}
        >
          {initials}
        </Text>
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
    </View>
  );

  if (onPress || onLongPress) {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
    gap: 4,
    width: 64,
  },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  initials: {
    fontFamily: "SpaceMono_700Bold",
    letterSpacing: 1,
  },
  name: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontFamily: "SpaceMono_400Regular",
    textAlign: "center",
  },
});
