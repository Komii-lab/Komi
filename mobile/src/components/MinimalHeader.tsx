import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

interface MinimalHeaderProps {
  statusText?: string;
  statusColor?: string; // e.g. '#10b981', '#f59e0b', '#ef4444'
  centerTitle?: string;
  rightBadge?: string;
  onRightPress?: () => void;
  rightIcon?: keyof typeof Ionicons.glyphMap;
}

export const MinimalHeader: React.FC<MinimalHeaderProps> = ({
  statusText = 'En línea',
  statusColor = '#10b981',
  centerTitle,
  rightBadge,
  onRightPress,
  rightIcon,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top, 8) }]}>
      <View style={styles.contentRow}>
        {/* Indicador de estado sutil a la izquierda */}
        <View style={styles.statusPill}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={styles.statusText} numberOfLines={1}>
            {statusText}
          </Text>
        </View>

        {/* Título o contexto central sutil */}
        {Boolean(centerTitle) && (
          <Text style={styles.centerTitle} numberOfLines={1}>
            {centerTitle}
          </Text>
        )}

        {/* Badge o botón derecho sutil */}
        {(Boolean(rightBadge) || Boolean(rightIcon)) && (
          <TouchableOpacity
            style={styles.rightAction}
            onPress={onRightPress}
            disabled={!onRightPress}
            activeOpacity={0.7}
          >
            {Boolean(rightBadge) && <Text style={styles.rightBadgeText}>{rightBadge}</Text>}
            {Boolean(rightIcon) && (
              <Ionicons
                name={rightIcon!}
                size={16}
                color="#a1a1aa"
                style={{ marginLeft: rightBadge ? 4 : 0 }}
              />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: '#09090b',
    borderBottomWidth: 1,
    borderBottomColor: '#18181b',
    paddingBottom: 6,
    paddingHorizontal: 14,
  },
  contentRow: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121215',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    maxWidth: '45%',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#d4d4d8',
  },
  centerTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#a1a1aa',
    textAlign: 'center',
    maxWidth: '35%',
  },
  rightAction: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  rightBadgeText: {
    fontSize: 11,
    color: '#a1a1aa',
    fontWeight: '600',
  },
});
