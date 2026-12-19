package com.presencial.app.ci

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.io.File

class PlayPromoteWorkflowTest {

    @Test
    fun `promocao so roda manualmente e reaproveita a versao que ja esta na Play`() {
        val workflow = file(".github/workflows/play-promote.yml")

        assertTrue(workflow.contains("workflow_dispatch:"))
        assertFalse(workflow.contains("\n  push:"), "Promover para produção nunca roda sozinho")
        assertTrue(workflow.contains("default: production"))
        assertTrue(workflow.contains("node scripts/promote-play-release.mjs com.presencial.app"))
        assertFalse(workflow.contains("bundleRelease"), "Não gera AAB novo")
        assertTrue(workflow.contains("npm ci --ignore-scripts --prefix scripts"), "Dependências travadas no lockfile")
    }

    @Test
    fun `script de promocao valida a edicao antes de enviar e repete com changesNotSentForReview se a Play pedir`() {
        val script = file("scripts/promote-play-release.mjs")

        assertTrue(script.indexOf("edits.validate") in 0 until script.indexOf("edits.commit"))
        assertTrue(script.contains("changesNotSentForReview = true"))
        assertTrue(script.contains("status: 'completed'"))
    }

    private fun file(path: String): String {
        val cwd = File(checkNotNull(System.getProperty("user.dir")))
        val root = generateSequence(cwd) { it.parentFile }
            .first { candidate -> File(candidate, ".github").isDirectory }
        return File(root, path).readText()
    }
}
