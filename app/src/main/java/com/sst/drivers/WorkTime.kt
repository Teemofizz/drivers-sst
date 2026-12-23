package com.sst.drivers

object WorkTime {
    fun overlapMinutes(startedAt: Long, endedAt: Long?, dayStart: Long, dayEnd: Long, now: Long): Long =
        maxOf(0L, minOf(endedAt ?: now, dayEnd, now) - maxOf(startedAt, dayStart)) / 60_000

    fun realTotal(rows: List<Map<String, Any?>>): Long = rows.filter { it["demo"] != true }
        .sumOf { (it["minutes"] as Number).toLong() }
}
