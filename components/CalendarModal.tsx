import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";

interface CalendarModalProps {
  visible: boolean;
  title: string;
  value: string;
  minDate?: string;
  allowClear?: boolean;
  onSelect: (dateStr: string) => void;
  onClose: () => void;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function parseDate(val: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date();
}

function toYmd(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export function formatDisplayDate(val: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return "";
  const [y, m, d] = val.split("-").map(Number);
  const shortMonth = MONTHS[m - 1]?.slice(0, 3) ?? "";
  return `${String(d).padStart(2, "0")} ${shortMonth} ${y}`;
}

/**
 * Minimalist monochrome calendar picker modal returning YYYY-MM-DD strings.
 */
export function CalendarModal({
  visible,
  title,
  value,
  minDate,
  allowClear = false,
  onSelect,
  onClose,
}: CalendarModalProps) {
  const initial = useMemo(() => parseDate(value), [value]);
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());

  useEffect(() => {
    if (visible) {
      const d = parseDate(value);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  }, [visible, value]);

  const today = new Date();
  const todayStr = toYmd(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const cells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) list.push(null);
    for (let d = 1; d <= daysInMonth; d++) list.push(d);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        className="flex-1 justify-end bg-black/40"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="rounded-t-2xl bg-surface p-5 gap-4"
        >
          {/* Header */}
          <View
            className="flex-row items-center justify-between pb-2.5"
            style={{
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: "#E4E4E7",
            }}
          >
            <Text className="font-semibold text-[15px] tracking-[-0.02em] text-on-surface">
              {title}
            </Text>
            <Pressable onPress={onClose}>
              <Text className="font-medium text-[13px] text-on-surface-muted">
                Done
              </Text>
            </Pressable>
          </View>

          {/* Month Navigation */}
          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={prevMonth}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal active:bg-surface-tonal-hover"
            >
              <ChevronLeft size={18} color="#09090B" strokeWidth={1.5} />
            </Pressable>

            <Text
              className="font-semibold text-[15px] text-on-surface"
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {MONTHS[viewMonth]} {viewYear}
            </Text>

            <Pressable
              onPress={nextMonth}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal active:bg-surface-tonal-hover"
            >
              <ChevronRight size={18} color="#09090B" strokeWidth={1.5} />
            </Pressable>
          </View>

          {/* Weekday Labels */}
          <View className="flex-row">
            {WEEKDAYS.map((day) => (
              <View key={day} className="flex-1 items-center py-1">
                <Text className="font-medium text-[12px] text-on-surface-muted">
                  {day}
                </Text>
              </View>
            ))}
          </View>

          {/* Day Grid */}
          <View className="gap-1">
            {Array.from({ length: cells.length / 7 }).map((_, rowIdx) => (
              <View key={rowIdx} className="flex-row">
                {cells.slice(rowIdx * 7, rowIdx * 7 + 7).map((day, colIdx) => {
                  if (!day) {
                    return <View key={`empty-${colIdx}`} className="flex-1 h-10" />;
                  }
                  const dateStr = toYmd(viewYear, viewMonth, day);
                  const isSelected = value === dateStr;
                  const isToday = todayStr === dateStr;
                  const isDisabled = Boolean(minDate && dateStr < minDate);
                  return (
                    <Pressable
                      key={dateStr}
                      disabled={isDisabled}
                      onPress={() => {
                        onSelect(dateStr);
                        onClose();
                      }}
                      className="flex-1 h-10 items-center justify-center"
                    >
                      <View
                        className={`h-9 w-9 items-center justify-center rounded-full ${
                          isSelected
                            ? "bg-primary"
                            : isToday
                            ? "bg-surface-tonal"
                            : ""
                        } ${isDisabled ? "opacity-25" : ""}`}
                      >
                        <Text
                          className={`font-medium text-[14px] ${
                            isSelected ? "text-on-primary" : "text-on-surface"
                          }`}
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {day}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Footer Quick Actions */}
          <View className="flex-row items-center justify-between pt-1">
            {allowClear ? (
              <Pressable
                onPress={() => {
                  onSelect("");
                  onClose();
                }}
                className="rounded-full bg-surface-tonal px-4 py-2 active:bg-surface-tonal-hover"
              >
                <Text className="font-medium text-[13px] text-on-surface-tonal">
                  Clear
                </Text>
              </Pressable>
            ) : (
              <View />
            )}

            <Pressable
              disabled={Boolean(minDate && todayStr < minDate)}
              onPress={() => {
                onSelect(todayStr);
                onClose();
              }}
              className={`rounded-full bg-surface-tonal px-4 py-2 active:bg-surface-tonal-hover ${
                minDate && todayStr < minDate ? "opacity-35" : ""
              }`}
            >
              <Text className="font-medium text-[13px] text-on-surface-tonal">
                Today
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

