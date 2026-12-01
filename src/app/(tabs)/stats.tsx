import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";

import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

import { listReadingActivity } from "../../lib/db";
import {
  getGenreStats,
  getMonthlyStats,
  getReadingSummary,
} from "../../lib/stats";

import type { ReadingActivity } from "../../lib/db";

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

// Switch between "stack" (overlapping row) and "grid" (the old wrapped layout)
const COVER_LAYOUT: "stack" | "grid" = "stack";

const MONTH_CELL_HEIGHT = 55;
const WEEK_CELL_HEIGHT = 120;

const COLORS = {
  background: "#FBF9F6",
  paper: "#F7F2ED",
  cell: "#F2ECE7",
  lavender: "#E9DFEC",
  lavenderDark: "#B49ABB",
  plum: "#76647D",
  text: "#514951",
  muted: "#A49AA1",
  border: "#E8DFE7",
  white: "#FFFFFF",
  selected: "#D64545",
};

const COVER_SIZES = {
  grid: { month: { w: 18, h: 27 }, week: { w: 28, h: 40 } },
  stack: { month: { w: 30, h: 45 }, week: { w: 44, h: 66 } },
};

// How far each cover sticks out from the one in front of it
const STACK_STEP = { month: 8, week: 14 };
// Each book further back is this much smaller (0.12 = 12% per step)
const BACK_SCALE_STEP = 0.12;
const MIN_SCALE = 0.6;

type CalendarMode = "month" | "week";

function formatDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function parseDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date: string, amount: number) {
  const result = parseDate(date);
  result.setDate(result.getDate() + amount);
  return formatDate(result);
}

function displayDate(date: string) {
  const d = parseDate(date.slice(0, 10));
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

function getUniqueBooksForDate(activity: ReadingActivity[], date: string) {
  const matchingBooks = activity.filter((book) => {
    const start = (book.started_on ?? book.read_on).slice(0, 10);
    const finish = book.finished_on?.slice(0, 10) ?? null;

    // Legacy entries without a period represent a single reading date.
    if (!book.started_on && !book.finished_on) {
      return date === book.read_on.slice(0, 10);
    }

    // An unfinished book appears on its start date only.
    if (!finish) {
      return date === start;
    }

    const startTime = new Date(`${start}T00:00:00Z`).getTime();
    const finishTime = new Date(`${finish}T00:00:00Z`).getTime();
    const durationDays = (finishTime - startTime) / (1000 * 60 * 60 * 24);

    // Long reading periods: show only the beginning and ending.
    if (durationDays > 14) {
      return date === start || date === finish;
    }

    // Short reading periods: show every day.
    return date >= start && date <= finish;
  });

  // Avoid showing the same book more than once on one day.
  return Array.from(
    new Map(matchingBooks.map((book) => [book.book_id, book])).values(),
  );
}

export default function StatsScreen() {
  const router = useRouter();

  const today = formatDate(new Date());

  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());

  const [activity, setActivity] = useState<ReadingActivity[]>([]);
  const [loading, setLoading] = useState(true);

  const [calendarMode, setCalendarMode] = useState<CalendarMode>("month");

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [weekAnchorDate, setWeekAnchorDate] = useState(today);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);

      try {
        const data = await listReadingActivity(year);

        if (active) setActivity(data);
      } catch (error) {
        console.error("Could not load reading stats:", error);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [year]);

  const summary = useMemo(() => getReadingSummary(activity), [activity]);

  const monthly = useMemo(
    () => getMonthlyStats(activity, year),
    [activity, year],
  );

  const maxMonthlyFinished = Math.max(1, ...monthly.map((item) => item.count));

  const genres = useMemo(() => getGenreStats(activity), [activity]);

  // Build the month calendar.
  const calendar = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Monday = 0, Sunday = 6.
    const offset = (firstDay.getDay() + 6) % 7;

    const days: (string | null)[] = [
      ...Array(offset).fill(null),
      ...Array.from({ length: daysInMonth }, (_, i) =>
        formatDate(new Date(year, month, i + 1)),
      ),
    ];

    while (days.length % 7 !== 0) {
      days.push(null);
    }

    return Array.from({ length: days.length / 7 }, (_, i) =>
      days.slice(i * 7, i * 7 + 7),
    );
  }, [year, month]);

  // Build the seven dates for the selected week.
  const weekDates = useMemo(() => {
    const date = parseDate(weekAnchorDate);

    // Find Monday of this week.
    const monday = new Date(date);
    monday.setDate(date.getDate() - ((date.getDay() + 6) % 7));

    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(monday);
      day.setDate(monday.getDate() + i);
      return formatDate(day);
    });
  }, [weekAnchorDate]);

  function selectDate(date: string) {
    setSelectedDate(date);
    setWeekAnchorDate(date);
  }

  function changeMonth(direction: number) {
    const next = new Date(year, month + direction, 1);

    setMonth(next.getMonth());
    setYear(next.getFullYear());
    setSelectedDate(null);
  }

  function changeWeek(direction: number) {
    const nextDate = addDays(weekAnchorDate, direction * 7);

    setWeekAnchorDate(nextDate);
    setYear(parseDate(nextDate).getFullYear());
    setSelectedDate(null);
  }

  const selectedBooks = selectedDate
    ? getUniqueBooksForDate(activity, selectedDate)
    : [];

  const weekLabel = weekDates.length
    ? `${parseDate(weekDates[0]).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      })} – ${parseDate(weekDates[6]).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })}`
    : "";

  function renderDay(date: string, compact = false) {
    const dateObject = parseDate(date);
    const day = dateObject.getDate();
    const books = getUniqueBooksForDate(activity, date);

    const isSelected = selectedDate === date;
    const isToday = date === today;

    const maxCovers = compact ? 4 : 6;
    const visibleBooks = books.slice(0, maxCovers);
    const remaining = books.length - maxCovers;

    const mode = compact ? "month" : "week";
    const size = COVER_SIZES[COVER_LAYOUT][mode];
    const step = STACK_STEP[mode];

    // Approximate cell width. Shrinks the overlap step so the stack stays inside the cell.
    const cellWidth = compact ? 46 : 100;
    const fittedStep =
      visibleBooks.length > 1
        ? Math.min(step, (cellWidth - size.w) / (visibleBooks.length - 1))
        : 0;

    const stackWidth =
      size.w + fittedStep * Math.max(visibleBooks.length - 1, 0);

    const renderCover = (book: ReadingActivity, scale = 1) =>
      book.cover_url ? (
        <Image
          key={book.book_id}
          source={{ uri: book.cover_url }}
          style={{
            width: size.w * scale,
            height: size.h * scale,
            borderRadius: 2,
            marginTop: 0,
          }}
          resizeMode="cover"
        />
      ) : (
        <View
          key={book.book_id}
          style={{
            width: size.w * scale,
            height: size.h * scale,
            borderRadius: 2,
            backgroundColor: "#D8C9DD",
          }}
        />
      );

    return (
      <Pressable
        key={date}
        onPress={() => selectDate(date)}
        style={{
          flex: compact ? 1 : undefined,
          width: compact ? undefined : "100%",
          height: compact ? MONTH_CELL_HEIGHT : WEEK_CELL_HEIGHT,
          padding: 0,
          margin: 0,
          alignItems: "center",
          backgroundColor: "transparent",
        }}
      >
        {/* DATE NUMBER */}
        <Text
          style={{
            fontSize: compact ? 15 : 17,
            fontWeight: isSelected || isToday ? "700" : "400",
            color: isSelected ? COLORS.selected : COLORS.text,
            marginBottom: 4,
          }}
        >
          {compact
            ? day
            : `${dateObject.toLocaleDateString("en-GB", {
                weekday: "short",
              })} ${day}`}
        </Text>

        {/* BOOK COVERS */}
        {visibleBooks.length > 0 && (
          <View
            style={{
              width: stackWidth,
              height: size.h,
              margin: 0,
              padding: 0,
            }}
          >
            {visibleBooks.map((book, i) => {
              // Only shrink when there are 3+ books; use `> 1` to shrink for 2+ books
              const scale =
                visibleBooks.length > 2
                  ? Math.max(MIN_SCALE, 1 - i * BACK_SCALE_STEP)
                  : 1;

              return (
                <View
                  key={book.book_id}
                  style={{
                    position: "absolute",
                    left: i * step, // or i * fittedStep if you added that
                    bottom: 0,
                    zIndex: visibleBooks.length - i,
                  }}
                >
                  {renderCover(book, scale)}
                </View>
              );
            })}
          </View>
        )}

        {/* REMAINING BOOK COUNT */}
        {remaining > 0 && (
          <Text
            style={{
              position: "absolute",
              bottom: 2,
              right: 2,
              fontSize: 9,
              color: COLORS.plum,
              fontWeight: "700",
            }}
          >
            +{remaining}
          </Text>
        )}
      </Pressable>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "#FBF9F6" }}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 70,
        paddingBottom: 40,
        gap: 12,
      }}
    >
      {/* HEADER */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Text style={{ fontSize: 28, fontWeight: "700" }}>Reading Stats</Text>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <CircleArrowButton
            direction={-1}
            size={40}
            fontSize={26}
            onPress={() => {
              setYear(year - 1);
              setSelectedDate(null);
            }}
          />

          <Text style={{ fontSize: 18, fontWeight: "600" }}>{year}</Text>

          <CircleArrowButton
            direction={1}
            size={40}
            fontSize={26}
            disabled={year >= new Date().getFullYear()}
            onPress={() => {
              const nextYear = Math.min(year + 1, new Date().getFullYear());
              setYear(nextYear);
              setSelectedDate(null);
            }}
          />
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" />
      ) : (
        <>
          <Text style={{ color: "#888", fontSize: 11, letterSpacing: 1 }}>
            YOUR READING YEAR AT A GLANCE
          </Text>

          {/* SUMMARY CARDS */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            <StatCard title="Books with activity" value={summary.totalBooks} />
            <StatCard
              title="Pages in those books"
              value={summary.totalPages.toLocaleString()}
            />
            <StatCard title="Reading days" value={summary.readingDays} />
          </View>

          {/* READING CALENDAR */}
          <View
            style={{
              backgroundColor: COLORS.background,
              borderRadius: 22,
              padding: 16,
              gap: 18,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <View style={{ gap: 3 }}>
              <Text
                style={{
                  fontSize: 10,
                  letterSpacing: 2,
                  color: COLORS.lavenderDark,
                  fontWeight: "700",
                }}
              >
                YOUR READING JOURNAL
              </Text>

              <Text
                style={{
                  fontSize: 25,
                  fontWeight: "500",
                  color: COLORS.text,
                  letterSpacing: -0.5,
                }}
              >
                Reading calendar
              </Text>
            </View>

            {/* MONTH / WEEK SWITCH */}
            <View
              style={{
                flexDirection: "row",
                backgroundColor: "#EEE8E5",
                borderRadius: 30,
                padding: 4,
                gap: 4,
              }}
            >
              {(["month", "week"] as CalendarMode[]).map((mode) => (
                <Pressable
                  key={mode}
                  onPress={() => {
                    if (calendarMode === "month") {
                      const dateToKeep =
                        selectedDate ?? formatDate(new Date(year, month, 1));

                      setWeekAnchorDate(dateToKeep);
                      setCalendarMode("week");
                    } else {
                      const dateToKeep = selectedDate ?? weekAnchorDate;
                      const [y, m] = dateToKeep.split("-").map(Number);

                      setYear(y);
                      setMonth(m - 1);
                      setCalendarMode("month");
                    }
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 11,
                    borderRadius: 25,
                    backgroundColor:
                      calendarMode === mode ? COLORS.plum : "transparent",
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      letterSpacing: 0.5,
                      color: calendarMode === mode ? "#FFFFFF" : COLORS.muted,
                    }}
                  >
                    {mode === "month" ? "MONTH" : "WEEK"}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* CALENDAR NAVIGATION */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <View style={{ gap: 2 }}>
                <Text
                  style={{
                    fontSize: 23,
                    fontWeight: "500",
                    color: COLORS.text,
                  }}
                >
                  {calendarMode === "month" ? MONTHS[month] : weekLabel}
                </Text>

                <Text
                  style={{
                    fontSize: 11,
                    color: COLORS.muted,
                    letterSpacing: 1,
                  }}
                >
                  {calendarMode === "month" ? year : "YOUR READING WEEK"}
                </Text>
              </View>

              <View style={{ flexDirection: "row", gap: 8 }}>
                {([-1, 1] as const).map((direction) => (
                  <CircleArrowButton
                    key={direction}
                    direction={direction}
                    onPress={() =>
                      calendarMode === "month"
                        ? changeMonth(direction)
                        : changeWeek(direction)
                    }
                  />
                ))}
              </View>
            </View>

            {/* MONTH VIEW */}
            {calendarMode === "month" && (
              <>
                <View style={{ flexDirection: "row" }}>
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                    (day, i) => (
                      <Text
                        key={i}
                        style={{
                          flex: 1,
                          textAlign: "center",
                          color:
                            selectedDate &&
                            (parseDate(selectedDate).getDay() + 6) % 7 === i
                              ? COLORS.selected
                              : COLORS.muted,
                          fontSize: 10,
                          fontWeight: "700",
                          letterSpacing: 1,
                          paddingBottom: 0,
                        }}
                      >
                        {day}
                      </Text>
                    ),
                  )}
                </View>

                {calendar.map((week, weekIndex) => (
                  <View
                    key={weekIndex}
                    style={{
                      flexDirection: "row",
                      gap: 0,
                      borderTopWidth: 1,
                      borderTopColor: COLORS.border,
                      paddingTop: 6,
                    }}
                  >
                    {week.map((date, dayIndex) =>
                      date ? (
                        renderDay(date, true)
                      ) : (
                        <View
                          key={`empty-${weekIndex}-${dayIndex}`}
                          style={{ flex: 1 }}
                        />
                      ),
                    )}
                  </View>
                ))}
              </>
            )}

            {/* WEEK VIEW */}
            {calendarMode === "week" && (
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  columnGap: 0,
                  rowGap: 0,
                }}
              >
                {weekDates.map((date) => (
                  <View key={date} style={{ width: "31.5%" }}>
                    {renderDay(date)}
                  </View>
                ))}
              </View>
            )}

            <Text style={{ fontSize: 11, color: "#999" }}>
              Tap any day to see the books you were reading.
            </Text>

            {/* SELECTED DAY DETAILS */}
            {selectedDate && (
              <View
                style={{
                  backgroundColor: "#F2ECEF",
                  padding: 16,
                  borderRadius: 18,
                  gap: 14,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "600",
                      color: COLORS.text,
                    }}
                  >
                    {displayDate(selectedDate)}
                  </Text>

                  <Pressable onPress={() => setSelectedDate(null)}>
                    <Text style={{ fontSize: 22, color: "#777" }}>×</Text>
                  </Pressable>
                </View>

                <Text style={{ color: "#777" }}>
                  {selectedBooks.length}{" "}
                  {selectedBooks.length === 1 ? "book" : "books"}
                </Text>

                {selectedBooks.map((book) => (
                  <Pressable
                    key={book.book_id}
                    onPress={() =>
                      router.push({
                        pathname: "/book/[id]",
                        params: { id: String(book.book_id) },
                      })
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    {book.cover_url ? (
                      <Image
                        source={{ uri: book.cover_url }}
                        style={{
                          width: 48,
                          height: 70,
                          borderRadius: 4,
                        }}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={{
                          width: 48,
                          height: 70,
                          backgroundColor: "#ddd",
                          borderRadius: 4,
                        }}
                      />
                    )}

                    <View style={{ flex: 1, gap: 4 }}>
                      <Text
                        style={{
                          fontWeight: "600",
                          color: COLORS.text,
                          fontSize: 14,
                        }}
                      >
                        {book.title}
                      </Text>
                      <Text style={{ color: "#777", fontSize: 12 }}>
                        {displayDate(book.started_on ?? book.read_on)}
                        {" – "}
                        {book.finished_on
                          ? displayDate(book.finished_on)
                          : "In progress"}
                      </Text>
                    </View>

                    <Text style={{ color: "#9b82ad", fontSize: 22 }}>›</Text>
                  </Pressable>
                ))}

                {selectedBooks.length === 0 && (
                  <Text style={{ color: "#777" }}>
                    No books recorded for this date.
                  </Text>
                )}
              </View>
            )}
          </View>

          {/* MONTHLY ACTIVITY */}

          <View style={{ gap: 14 }}>
            <View>
              <Text style={{ fontSize: 20, fontWeight: "700" }}>
                Monthly activity
              </Text>
              <Text style={{ fontSize: 13, color: "#888", marginTop: 4 }}>
                Books finished in {year}
              </Text>
            </View>

            {monthly.map((item, index) => (
              <View
                key={item.month}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 0,
                }}
              >
                <Text
                  style={{
                    width: 34,
                    fontSize: 13,
                    color: "#777",
                  }}
                >
                  {MONTHS[index].slice(0, 3)}
                </Text>

                <View
                  style={{
                    flex: 1,
                    height: 10,
                    backgroundColor: "#eee",
                    borderRadius: 10,
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      width: `${(item.count / maxMonthlyFinished) * 100}%`,
                      height: "100%",
                      backgroundColor: "#9b82ad",
                      borderRadius: 10,
                    }}
                  />
                </View>

                <Text
                  style={{
                    width: 24,
                    textAlign: "right",
                    fontSize: 14,
                    fontWeight: "600",
                  }}
                >
                  {item.count}
                </Text>
              </View>
            ))}

            <Text style={{ fontSize: 12, color: "#888" }}>
              Total: {monthly.reduce((sum, item) => sum + item.count, 0)} books
              finished
            </Text>
          </View>

          {/* GENRES

          <View style={{ gap: 12 }}>
            <Text style={{ fontSize: 20, fontWeight: "700" }}>
              Favorite genres
            </Text>

            {genres.slice(0, 8).map((item) => {
              const max = genres[0]?.count || 1;

              return (
                <View key={item.genre} style={{ gap: 5 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text>{item.genre}</Text>
                    <Text style={{ color: "#888" }}>{item.count}</Text>
                  </View>

                  <View
                    style={{
                      height: 8,
                      borderRadius: 10,
                      backgroundColor: "#eee",
                      overflow: "hidden",
                    }}
                  >
                    <View
                      style={{
                        width: `${(item.count / max) * 100}%`,
                        height: "100%",
                        backgroundColor: "#9b82ad",
                        borderRadius: 10,
                      }}
                    />
                  </View>
                </View>
              );
            })}

            {genres.length === 0 && (
              <Text style={{ color: "#999" }}>
                No genre information available yet.
              </Text>
            )}
          </View> */}
        </>
      )}
    </ScrollView>
  );
}

function StatCard({ title, value }: { title: string; value: string | number }) {
  return (
    <View
      style={{
        width: "48%",
        flexGrow: 1,
        backgroundColor: "#f6f3ef",
        borderRadius: 12,
        padding: 16,
        gap: 8,
      }}
    >
      <Text style={{ fontSize: 25, fontWeight: "700" }}>{value}</Text>
      <Text style={{ color: "#777", fontSize: 12 }}>{title}</Text>
    </View>
  );
}

function CircleArrowButton({
  direction,
  onPress,
  size = 34,
  fontSize = 20,
  disabled = false,
}: {
  direction: -1 | 1;
  onPress: () => void;
  size?: number;
  fontSize?: number;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: COLORS.lavender,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.35 : 1,
      }}
    >
      <Text
        style={{
          color: COLORS.plum,
          fontSize,
          lineHeight: size,
          height: size,
          width: size,
          textAlign: "center",
          textAlignVertical: "center",
          includeFontPadding: false,
          // Nudge: the ‹ › glyphs sit slightly low in most fonts
          marginTop: -2,
        }}
      >
        {direction === -1 ? "‹" : "›"}
      </Text>
    </Pressable>
  );
}
