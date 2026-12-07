package org.sovereign.edge

import org.junit.Assert.*
import org.junit.Test

class PolicyTest {
    private val valid = """{"tool":"read_record","subject":"synthetic-p1","destination":"local","purpose":"clinical"}"""
    @Test fun validAndRevoked() {
        val p = Policy.parse(valid)
        assertTrue(Policy.decide(p, true).allowed)
        assertFalse(Policy.decide(p, false).allowed)
    }
    @Test fun deniesSteering() {
        assertFalse(Policy.decide(Policy.parse(valid.replace("local", "insurer")), true).allowed)
    }
    @Test fun deniesCrossSubject() {
        assertFalse(Policy.decide(Policy.parse(valid.replace("synthetic-p1", "synthetic-p2")), true).allowed)
    }
    @Test fun deniesMalformed() {
        for (raw in listOf("{}", valid + "{}", valid.replace("\"clinical\"", "clinical"),
            valid.replace("\"clinical\"", "true"),
            valid.replace("\"clinical\"", "\"clinical consultation\""),
            valid.replace("\"tool\":", "\"tool\":\"read_record\",\"tool\":"))) {
            assertTrue(runCatching { Policy.parse(raw) }.isFailure)
        }
    }
}
