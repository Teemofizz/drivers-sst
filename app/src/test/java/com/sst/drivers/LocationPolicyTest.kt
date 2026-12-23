package com.sst.drivers

import org.junit.Assert.*
import org.junit.Test

class LocationPolicyTest {
    @Test fun onlyTheThreeApprovedSitesAreAccepted() {
        for (id in LocationPolicy.siteIds) assertTrue(LocationPolicy.allowed(id, true, 150.0, 0.0, 10.0, "precise"))
        assertFalse(LocationPolicy.allowed("other", true, 150.0, 0.0, 10.0, "precise"))
        assertFalse(LocationPolicy.allowed("sst-office", false, 150.0, 0.0, 10.0, "precise"))
    }
    @Test fun accuracyCircleMustFitInsideTheRadius() {
        assertTrue(LocationPolicy.allowed("sst-office", true, 150.0, 129.0, 20.0, "precise"))
        assertTrue(LocationPolicy.allowed("sst-office", true, 150.0, 130.0, 20.0, "precise"))
        assertFalse(LocationPolicy.allowed("sst-office", true, 150.0, 131.0, 20.0, "precise"))
        assertFalse(LocationPolicy.allowed("sst-office", true, 150.0, 151.0, 1.0, "precise"))
    }
    @Test fun inaccuratePositionIsNotReportedAsOutside() {
        assertEquals("imprecise", LocationPolicy.quality(18.04, -63.11, 80.0, 1_000, false))
        assertFalse(LocationPolicy.allowed("sst-office", true, 150.0, 0.0, 80.0, "imprecise"))
    }
    @Test fun rejectsMockStaleAndInvalidLocations() {
        assertEquals("mock", LocationPolicy.quality(18.04, -63.11, 10.0, 1_000, true))
        assertEquals("stale", LocationPolicy.quality(18.04, -63.11, 10.0, 30_001, false))
        assertEquals("stale", LocationPolicy.quality(18.04, -63.11, 10.0, -1, false))
        assertEquals("invalid", LocationPolicy.quality(Double.NaN, -63.11, 10.0, 1_000, false))
        assertEquals("invalid", LocationPolicy.quality(18.04, 181.0, 10.0, 1_000, false))
        assertEquals("imprecise", LocationPolicy.quality(18.04, -63.11, Double.NaN, 1_000, false))
        assertEquals("precise", LocationPolicy.quality(18.04, -63.11, 50.0, 30_000, false))
    }
}
