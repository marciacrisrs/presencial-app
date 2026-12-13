package com.presencial.app.ci

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.io.File

class DependencyLocksTaskTest {

    @Test
    fun `resolveAndLockAll resolve o grafo de dependencias sem escolher artefatos`() {
        val task = rootBuildScript().substringAfter("tasks.register(\"resolveAndLockAll\")")
            .substringBefore("tasks.register(")

        // Resolver os arquivos de cada configuração quebra no classpath de androidTest do módulo app,
        // porque não há variante de biblioteca para escolher. O lockfile só precisa do grafo.
        assertFalse(task.contains("it.resolve()"))
        assertTrue(task.contains("incoming.resolutionResult.root"))
    }

    private fun rootBuildScript(): String {
        val cwd = File(checkNotNull(System.getProperty("user.dir")))
        val root = generateSequence(cwd) { it.parentFile }
            .first { candidate -> File(candidate, ".github").isDirectory }
        return File(root, "build.gradle.kts").readText()
    }
}
