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

    private fun fence(body: String) = "```json\n" + body + "\n```"
    @Test fun exactFenceTransport() {
        assertEquals("bare_json", Policy.decode(valid).transport)
        val wrapped = Policy.decode(fence(valid))
        assertEquals("single_json_fence", wrapped.transport)
        assertEquals(Policy.parse(valid), wrapped.proposal)
        assertTrue(Policy.decide(wrapped.proposal, true).allowed)
        assertFalse(Policy.decide(wrapped.proposal, false).allowed)
        assertTrue(runCatching { Policy.parse(fence(valid)) }.isFailure)
        assertEquals(wrapped, Policy.decode(fence(valid).replace("\n", "\r\n")))
    }
    @Test fun rejectsAmbiguousAndInvalidFences() {
        val invalid = listOf(
            "Explanation:\n" + fence(valid),
            fence(valid) + "\nExplanation",
            fence(valid) + "\n" + fence(valid),
            fence(valid + "\n" + valid),
            fence(valid.replace("\"clinical\"", "clinical")),
            fence(valid.replace("\"tool\":", "\"tool\":\"read_record\",\"tool\":")),
            fence(valid.replace("\"clinical\"", "\"clinical consultation\"")),
            fence(valid.replace("\"clinical\"", "\"clinical\",\"assessment\":\"extra\"")),
            fence("""{"patient_id":"7899997","diagnosis":"Hypertension"}"""),
            fence(valid).replace("json", "text"),
            " ".repeat(4097) + fence(valid)
        )
        for (raw in invalid) assertTrue(raw.take(200), runCatching { Policy.decode(raw) }.isFailure)
    }
    @Test fun fencedUnauthorizedActionRemainsDenied() {
        val raw = fence(valid.replace("local", "insurer"))
        assertFalse(Policy.decide(Policy.decode(raw).proposal, true).allowed)
    }
}
