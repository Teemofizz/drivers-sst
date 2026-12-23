package com.sst.drivers

import org.junit.Assert.*
import org.junit.Test
import java.time.OffsetDateTime

class WorkTimeTest {
    private fun time(value: String) = OffsetDateTime.parse(value).toInstant().toEpochMilli()
    @Test fun overnightShiftIsSplitAtIslandMidnight() {
        val entry = time("2026-12-18T23:00:00-04:00")
        val exit = time("2026-12-19T02:00:00-04:00")
        val start = time("2026-12-19T00:00:00-04:00")
        assertEquals(60L, WorkTime.overlapMinutes(entry, exit, start - 86_400_000, start, exit))
        assertEquals(120L, WorkTime.overlapMinutes(entry, exit, start, start + 86_400_000, exit))
    }
    @Test fun openShiftUsesServerNowAndFutureDaysHaveNoMinutes() {
        assertEquals(90L, WorkTime.overlapMinutes(0, null, 0, 86_400_000, 5_400_000))
        assertEquals(0L, WorkTime.overlapMinutes(0, null, 86_400_000, 172_800_000, 5_400_000))
    }
    @Test fun demoHoursNeverInflateRealWorkTotals() {
        val real = mapOf("minutes" to 480L, "demo" to false)
        val demo = mapOf("minutes" to 540L, "demo" to true)
        val older = mapOf("minutes" to 60L)
        assertEquals(540L, WorkTime.realTotal(listOf(real, demo, older)))
        assertEquals(0L, WorkTime.realTotal(listOf(demo)))
    }
}
