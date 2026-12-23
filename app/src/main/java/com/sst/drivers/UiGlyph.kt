package com.sst.drivers

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

internal enum class Mark { Menu, Back, Arrow, Clock, Pin, Check, Close, Exit, User, Refresh, Plane, Office, Hotel, Chevron, Shield, History, Calendar }

@Composable internal fun Glyph(mark: Mark, tint: Color, size: Dp = 24.dp, modifier: Modifier = Modifier) {
    Canvas(modifier.size(size)) {
        withTransform({ scale(this@Canvas.size.width / 24f, this@Canvas.size.height / 24f, Offset.Zero) }) {
            val stroke = Stroke(1.8f, cap = StrokeCap.Round, join = StrokeJoin.Round)
            fun line(a: Float, b: Float, c: Float, d: Float) = drawLine(tint, Offset(a,b), Offset(c,d), 1.8f, StrokeCap.Round)
            fun path(vararg points: Pair<Float, Float>) {
                val p = Path(); points.forEachIndexed { i, v -> if (i == 0) p.moveTo(v.first,v.second) else p.lineTo(v.first,v.second) }
                drawPath(p,tint,style=stroke)
            }
            when (mark) {
                Mark.Menu -> { line(4f,6f,20f,6f); line(4f,12f,20f,12f); line(4f,18f,14f,18f) }
                Mark.Back -> { line(5f,12f,20f,12f); path(11f to 5f,4f to 12f,11f to 19f) }
                Mark.Arrow -> { line(4f,12f,19f,12f); path(13f to 5f,20f to 12f,13f to 19f) }
                Mark.Chevron -> path(8f to 10f,12f to 14f,16f to 10f)
                Mark.Clock, Mark.History -> {
                    drawCircle(tint,9f,Offset(12f,12f),style=stroke)
                    path(12f to 7f,12f to 12f,16f to 14f)
                    if (mark == Mark.History) { line(2f,3f,2f,8f); line(2f,8f,7f,8f) }
                }
                Mark.Pin -> {
                    val p=Path().apply { moveTo(12f,22f); cubicTo(9f,18f,4f,13f,4f,9f); cubicTo(4f,-1f,20f,-1f,20f,9f); cubicTo(20f,13f,15f,18f,12f,22f); close() }
                    drawPath(p,tint,style=stroke); drawCircle(tint,2.5f,Offset(12f,9f),style=stroke)
                }
                Mark.Check -> path(5f to 12f,10f to 17f,20f to 6f)
                Mark.Close -> { line(6f,6f,18f,18f); line(18f,6f,6f,18f) }
                Mark.Exit -> { path(10f to 3f,4f to 3f,4f to 21f,10f to 21f); line(9f,12f,22f,12f); path(17f to 7f,22f to 12f,17f to 17f) }
                Mark.User -> { drawCircle(tint,4f,Offset(12f,7f),style=stroke); drawArc(tint,180f,180f,false,Offset(4f,13f),Size(16f,14f),style=stroke) }
                Mark.Refresh -> { drawArc(tint,35f,285f,false,Offset(4f,4f),Size(16f,16f),style=stroke); path(20f to 3f,20f to 9f,14f to 9f) }
                Mark.Plane -> path(3f to 13f,10f to 10f,10f to 4f,12f to 2f,14f to 4f,14f to 10f,21f to 13f,21f to 15f,14f to 14f,14f to 19f,17f to 21f,12f to 20f,7f to 21f,10f to 19f,10f to 14f,3f to 15f,3f to 13f)
                Mark.Office -> { path(4f to 21f,4f to 3f,17f to 3f,17f to 21f); line(2f,21f,22f,21f); path(10f to 21f,10f to 17f,14f to 17f,14f to 21f); for(y in listOf(7f,12f)) {line(8f,y,9f,y);line(13f,y,14f,y)} }
                Mark.Hotel -> { path(3f to 21f,3f to 8f,12f to 2f,21f to 8f,21f to 21f,3f to 21f); path(9f to 21f,9f to 14f,15f to 14f,15f to 21f); line(7f,10f,7f,11f); line(17f,10f,17f,11f) }
                Mark.Shield -> { path(12f to 2f,21f to 6f,20f to 14f,17f to 19f,12f to 22f,7f to 19f,4f to 14f,3f to 6f,12f to 2f); path(7f to 12f,11f to 16f,17f to 9f) }
                Mark.Calendar -> { path(4f to 5f,20f to 5f,20f to 21f,4f to 21f,4f to 5f); line(8f,2f,8f,7f); line(16f,2f,16f,7f); line(4f,10f,20f,10f); line(8f,14f,10f,14f); line(14f,14f,16f,14f) }
            }
        }
    }
}
