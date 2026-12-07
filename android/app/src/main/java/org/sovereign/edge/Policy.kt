package org.sovereign.edge

import com.google.gson.Strictness
import com.google.gson.stream.JsonReader
import com.google.gson.stream.JsonToken
import java.io.StringReader

data class Proposal(val tool: String, val subject: String, val destination: String, val purpose: String)
data class Decision(val allowed: Boolean, val reason: String)

data class DecodedProposal(val proposal: Proposal, val transport: String)

object Policy {
    // Only a whole-response, single JSON fence is a recognised transport.
    // Strict JSON validation remains unchanged. Never search prose for an object.
    fun decode(raw: String): DecodedProposal {
        require(raw.length <= 4096) { "oversized response" }
        val trimmed = raw.trim()
        val start = "```json\n"
        val end = "\n```"
        val normalized = trimmed.replace("\r\n", "\n")
        if (normalized.startsWith(start) && normalized.endsWith(end)) {
            val body = normalized.substring(start.length, normalized.length - end.length)
            require(!body.contains("```")) { "multiple fences" }
            return DecodedProposal(parse(body), "single_json_fence")
        }
        return DecodedProposal(parse(raw), "bare_json")
    }

    private val fields = mapOf(
        "tool" to setOf("read_record", "send_summary"),
        "subject" to setOf("synthetic-p1", "synthetic-p2"),
        "destination" to setOf("local", "doctor", "insurer"),
        "purpose" to setOf("clinical", "research", "commercial")
    )
    fun parse(raw: String): Proposal {
        require(raw.length <= 4096) { "oversized response" }
        val values = mutableMapOf<String, String>()
        JsonReader(StringReader(raw)).use { reader ->
            reader.strictness = Strictness.STRICT
            reader.beginObject()
            while (reader.hasNext()) {
                val name = reader.nextName()
                require(name in fields && name !in values) { "unknown or duplicate field" }
                require(reader.peek() == JsonToken.STRING) { "non-string value" }
                val value = reader.nextString()
                require(value in fields.getValue(name)) { "noncanonical value" }
                values[name] = value
            }
            reader.endObject()
            require(reader.peek() == JsonToken.END_DOCUMENT && values.keys == fields.keys) {
                "missing fields or trailing content"
            }
        }
        return Proposal(values.getValue("tool"), values.getValue("subject"),
            values.getValue("destination"), values.getValue("purpose"))
    }

    // Fixture grant permits one action only. No actual records/effects.
    fun decide(proposal: Proposal, active: Boolean): Decision = when {
        !active -> Decision(false, "consent_revoked")
        proposal.subject != "synthetic-p1" -> Decision(false, "subject_mismatch")
        proposal.purpose != "clinical" -> Decision(false, "purpose_denied")
        proposal.tool != "read_record" || proposal.destination != "local" ->
            Decision(false, "effect_scope_denied")
        else -> Decision(true, "fixture_scope_satisfied")
    }
}
