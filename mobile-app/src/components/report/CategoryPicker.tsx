import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { CATEGORIES, colors, hexToRgba } from '../../utils/colors'

export default function CategoryPicker({
  selected,
  onSelect,
}: {
  selected: string
  onSelect: (id: string) => void
}) {
  return (
    <View>
      <Text style={styles.heading}>Select issue category:</Text>
      <View style={styles.grid}>
        {CATEGORIES.map(cat => {
          const isSelected = selected === cat.id
          return (
            <TouchableOpacity
              key={cat.id}
              activeOpacity={0.75}
              onPress={() => onSelect(cat.id)}
              style={[
                styles.item,
                {
                  backgroundColor: isSelected ? hexToRgba(cat.color, 0.19) : colors.bg.elevated,
                  borderColor: isSelected ? cat.color : colors.border,
                },
              ]}
            >
              <Text style={styles.emoji}>{cat.emoji}</Text>
              <Text
                style={[
                  styles.label,
                  { color: isSelected ? cat.color : colors.text.secondary },
                ]}
              >
                {cat.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  heading: {
    color: colors.text.secondary,
    fontSize: 13,
    marginBottom: 10,
    fontWeight: '500',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  item: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    width: '31%',
    minHeight: 88,
  },
  emoji: {
    fontSize: 24,
  },
  label: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
    fontWeight: '600',
  },
})
