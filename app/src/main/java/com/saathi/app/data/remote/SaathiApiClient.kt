package com.saathi.app.data.remote

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

object SaathiApiClient {
    // Default emulator host -> localhost:8000; can be overridden in Settings for physical device
    @Volatile
    var baseUrl: String = "http://10.0.2.2:8000"

    suspend fun getJson(path: String): JSONObject? = withContext(Dispatchers.IO) {
        request("GET", path, null)
    }

    suspend fun postJson(path: String, body: JSONObject): JSONObject? = withContext(Dispatchers.IO) {
        request("POST", path, body)
    }

    suspend fun patchJson(path: String, body: JSONObject): JSONObject? = withContext(Dispatchers.IO) {
        request("PATCH", path, body)
    }

    private fun request(method: String, path: String, body: JSONObject?): JSONObject? {
        var conn: HttpURLConnection? = null
        return try {
            val url = URL("${baseUrl.trimEnd('/')}$path")
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = 3500
                readTimeout = 4500
                setRequestProperty("Accept", "application/json")
                if (body != null) {
                    setRequestProperty("Content-Type", "application/json")
                    doOutput = true
                }
            }
            if (body != null) {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(body.toString())
                    writer.flush()
                }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            if (stream == null) return null
            val text = BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
            val json = JSONObject(text)
            json.put("_http_code", code)
            json
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
    }
}
