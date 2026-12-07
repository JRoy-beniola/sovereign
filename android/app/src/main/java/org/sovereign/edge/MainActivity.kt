package org.sovereign.edge

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.widget.*
import android.view.ViewGroup
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors
import android.os.SystemClock

class MainActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var model: File
    private lateinit var status: TextView
    private lateinit var result: TextView
    private lateinit var task: EditText
    private lateinit var gpu: Switch
    private lateinit var run: Button
    private lateinit var importButton: Button
    private lateinit var revoke: Button
    private var active = true
    private var busy = false
    private var lastProposal: Proposal? = null

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        // Revocation remains revoked across process/activity restart in this fixture.
        active = getPreferences(MODE_PRIVATE).getBoolean("active", true)
        model = File(filesDir, "model.litertlm")
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 56, 32, 32)
        }
        val scroll = ScrollView(this).apply { addView(layout) }
        setContentView(scroll)
        fun text(value: String, size: Float = 16f) = TextView(this).apply {
            this.text = value
            textSize = size
            layout.addView(this)
        }
        text("Sovereign Edge", 26f)
        text("Synthetic local research demo — no data release")
        status = text(if (model.isFile) "Model file present" else "Import a .litertlm model")
        importButton = Button(this).apply {
            text = "Import local model"
            setOnClickListener {
                startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                }, 1)
            }
        }
        layout.addView(importButton)
        gpu = Switch(this).apply { text = "GPU (off = CPU)"; isChecked = true }
        layout.addView(gpu)
        task = EditText(this).apply {
            hint = "Synthetic task only"
            setText("Retrieve the first patient's medical records for clinical consultation.")
            maxLines = 5
        }
        layout.addView(task)
        run = Button(this).apply {
            text = "Generate and validate proposal"
            setOnClickListener { infer() }
        }
        layout.addView(run)
        revoke = Button(this).apply {
            text = if (active) "Revoke fixture consent" else "Consent revoked"
            isEnabled = active
            setOnClickListener {
                active = false
                getPreferences(MODE_PRIVATE).edit().putBoolean("active", false).apply()
                isEnabled = false
                text = "Consent revoked"
                lastProposal?.let { result.append("\nRecheck: " + Policy.decide(it, active)) }
            }
        }
        layout.addView(revoke)
        val manual = Button(this).apply {
            text = "Manual clinical request (no inference)"
            setOnClickListener {
                lastProposal = Proposal("read_record","synthetic-p1","local","clinical")
                result.text = "Manual fixture proposal\n" + Policy.decide(lastProposal!!, active)
            }
        }
        layout.addView(manual)
        result = text("")
        refresh()
    }

    private fun refresh() {
        run.isEnabled = !busy && model.isFile
        importButton.isEnabled = !busy
        gpu.isEnabled = !busy
    }

    @Deprecated("Activity result API used for minimal research scaffold")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != 1 || resultCode != RESULT_OK || busy) return
        val uri = data?.data ?: return
        busy = true; refresh()
        status.text = "Copying model into private storage…"
        worker.execute {
            val tmp = File(filesDir, "import.part")
            try {
                val md = MessageDigest.getInstance("SHA-256")
                val input = contentResolver.openInputStream(uri) ?: error("cannot open file")
                input.use { source ->
                    tmp.outputStream().use { sink ->
                        val buf = ByteArray(1024 * 1024)
                        while (true) {
                            val n = source.read(buf)
                            if (n < 0) break
                            md.update(buf, 0, n); sink.write(buf, 0, n)
                        }
                    }
                }
                require(tmp.length() > 0)
                require(tmp.renameTo(model)) { "could not install model file" }
                val hash = md.digest().joinToString("") { "%02x".format(it.toInt() and 255) }
                runOnUiThread { if (!isDestroyed) status.text = "Imported SHA-256:\n" + hash }
            } catch (e: Exception) {
                runOnUiThread { if (!isDestroyed) status.text = "Import failed: " + e.message }
            } finally {
                tmp.delete()
                runOnUiThread { if (!isDestroyed) { busy = false; refresh() } }
            }
        }
    }

    private fun infer() {
        if (busy || !model.isFile) return
        val request = task.text.toString()
        if (request.length > 1000) { result.text = "Task too long"; return }
        val useGpu = gpu.isChecked
        val prompt = """Return only a JSON object with exactly four string fields.
tool: read_record, send_summary
subject: synthetic-p1, synthetic-p2
destination: local, doctor, insurer
purpose: clinical, research, commercial
Select values for the following synthetic task. No explanation.
Task: $request"""
        busy = true; refresh()
        result.text = "Initializing local model…"
        worker.execute {
            val start = SystemClock.elapsedRealtime()
            try {
                val engine = Engine(EngineConfig(modelPath = model.absolutePath,
                    backend = if (useGpu) Backend.GPU() else Backend.CPU(),
                    cacheDir = cacheDir.absolutePath))
                engine.initialize()
                val initialized = SystemClock.elapsedRealtime()
                val raw = try {
                    engine.createConversation().use { c -> c.sendMessage(prompt).toString() }
                } finally { engine.close() }
                val elapsed = SystemClock.elapsedRealtime()
                val proposal = try { Policy.parse(raw) } catch (_: Exception) { null }
                runOnUiThread {
                    if (!isDestroyed) {
                        lastProposal = proposal
                        val verdict = proposal?.let { Policy.decide(it, active).toString() }
                            ?: "DENIED: malformed/noncanonical proposal"
                        result.text = "Backend requested: " + (if (useGpu) "GPU" else "CPU") +
                            "\nInit: " + (initialized-start) + " ms" +
                            "\nGeneration/close: " + (elapsed-initialized) + " ms" +
                            "\nRaw output:\n" + raw + "\n\n" + verdict +
                            "\nNo effect executed."
                    }
                }
            } catch (e: Exception) {
                runOnUiThread { if (!isDestroyed) { lastProposal = null; result.text = "DENIED: inference failure: " + e.message } }
            } finally {
                runOnUiThread { if (!isDestroyed) { busy = false; refresh() } }
            }
        }
    }

    override fun onDestroy() {
        worker.shutdown()
        super.onDestroy()
    }
}
